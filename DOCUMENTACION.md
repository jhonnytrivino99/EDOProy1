# Documentación Completa: Simulador de Dinámica Térmica para Racks de Alta Densidad

Este documento detalla la arquitectura web, el funcionamiento del código, las restricciones del modelo y la integración de Ecuaciones Diferenciales Ordinarias (EDO) en el simulador.

---

## 1. Visión General de la Aplicación Web

El simulador es una aplicación de una sola página (SPA) diseñada con tecnologías web puras (Vanilla Web) para garantizar máxima velocidad, flexibilidad y una estética de grado empresarial (Dark Mode y Glassmorphism).

### Stack Tecnológico
- **HTML5:** Estructura semántica de la interfaz.
- **CSS3 Vanilla:** Sistema de diseño personalizado utilizando variables CSS, Flexbox, Grid y filtros de desenfoque (`backdrop-filter`) para los paneles semitransparentes.
- **JavaScript (ES6):** Lógica matemática y manipulación del DOM sin frameworks pesados.
- **Chart.js:** Librería de visualización de datos utilizada para trazar la curva exponencial de temperaturas.
- **KaTeX:** Librería de renderizado tipográfico que interpreta sintaxis LaTeX y dibuja las ecuaciones matemáticas en pantalla en tiempo real.
- **Vite:** Herramienta de construcción y servidor de desarrollo para ejecutar la aplicación localmente y en red (`npm run dev`).

---

## 2. Aplicación de la EDO en el Programa

El "Motor Matemático" del simulador se fundamenta en la **Ley de Enfriamiento/Calentamiento de Newton**, la cual establece que la tasa de cambio de la temperatura de un objeto es proporcional a la diferencia de temperatura entre el objeto y el ambiente.

### Modelo Matemático
La ecuación diferencial inicial es:
$$ \frac{dT}{dt} = -k(T - T_m) $$
Donde:
- $T$: Temperatura del servidor en el tiempo $t$.
- $T_m$: Temperatura del medio ambiente constante.
- $k$: Constante de proporcionalidad térmica (tasa de disipación/calentamiento).

Al resolver esta EDO mediante el método de **Variables Separables**, integramos ambos lados para encontrar la Solución General:
$$ T(t) = T_m + C e^{-kt} $$

### El Algoritmo en Código (Problema de Valor Inicial)
Cuando el usuario presiona "Ejecutar Simulación", el programa debe "calibrar" la fórmula descubriendo $C$ y $k$ basado en las lecturas de los sensores físicos ingresados:

1. **Cálculo de C:** En el instante de la falla ($t = 0$), la temperatura es $T_0$.
   $$ T(0) = T_m + C e^{0} \implies C = T_0 - T_m $$
   *En el código JavaScript: `const C = T0 - Tm;`*

2. **Cálculo de k:** Tras un tiempo de muestra $t_1$, la temperatura sube a $T_1$. Se despeja $k$:
   $$ T_1 = T_m + C e^{-k \cdot t_1} \implies e^{-k \cdot t_1} = \frac{T_1 - T_m}{C} \implies -k \cdot t_1 = \ln\left(\frac{T_1 - T_m}{C}\right) $$
   $$ k = -\frac{1}{t_1} \ln\left(\frac{T_1 - T_m}{T_0 - T_m}\right) $$
   *En el código JavaScript: `const k = -(1 / t1) * Math.log((T1 - Tm) / C);`*

---

## 3. Funcionamiento de las Funciones JavaScript (`app.js`)

El archivo `app.js` es el núcleo lógico del simulador y contiene tres funciones principales:

### `runSimulation()`
Es el controlador principal que se activa al hacer clic en el botón.
1. Lee y valida los datos de entrada del panel izquierdo.
2. Calcula matemáticamente $C$ y $k$ aplicando el logaritmo natural (`Math.log()`).
3. Calcula el **Tiempo Crítico** ($t_{crit}$) al que se llegará a la temperatura de fusión ($T_{crit}$) despejando el tiempo $t$ de la ecuación general.
4. Invoca a KaTeX para renderizar la fórmula general actualizada en pantalla con la tipografía LaTeX.
5. Pasa los datos a `startCountdown` y a `generateChartData`.

### `startCountdown(remainingMinutes)`
Maneja la alerta de emergencia visual.
- Recibe el tiempo útil restante de los ingenieros ($t_{crit} - t_1$).
- Utiliza la función `setInterval()` del navegador para disminuir los segundos en bucle cada 1000 milisegundos.
- Actualiza el DOM (pantalla) para mostrar el formato `MM:SS`.
- Modifica las clases CSS añadiendo `.critical` para disparar las animaciones rojas intermitentes si hay riesgo o si el tiempo llega a `00:00`.

### `generateChartData(Tm, C, k, t1, tcrit, T0, T1, Tcrit)`
Genera el conjunto de datos para que Chart.js dibuje la curva perfecta.
- Implementa un bucle `for` que va desde $t=0$ hasta un poco más allá del tiempo crítico ($t_{crit} \times 1.1$).
- En cada iteración (paso), evalúa la solución general $T(t)$ y guarda el resultado en un arreglo de puntos `(t, T)`.
- Identifica y marca los puntos exactos de interés ($T_0, T_1, T_{crit}$) para que resalten visualmente sobre la línea naranja.
- Llama a `initChart()` para inyectar estos datos en el elemento `<canvas>`.

---

## 4. Restricciones y Supuestos del Modelo

Al modelar la dinámica térmica de un Rack de servidores usando esta EDO de primer orden simple, asumimos y nos limitamos a lo siguiente:

1. **Constancia del Medio Ambiente ($T_m$):** El modelo asume que el aire del pasillo frío permanece exactamente a la temperatura inicial reportada a lo largo del tiempo. En un desastre real de un Data Center, $T_m$ también subiría de forma paulatina, lo que requeriría un sistema de EDO acoplado o ecuaciones parciales (EDP) de calor.
2. **Generación de Calor Lineal vs Exponencial:** La ley de enfriamiento de Newton fue ideada para cuerpos inertes que se enfrían. En este simulador, la estamos utilizando para modelar el **calentamiento**. Por ello, el programa requiere matemáticamente que $T_1 > T_0 > T_m$ para que $k$ sea negativa (lo que provoca un crecimiento exponencial).
3. **Masa Térmica Uniforme:** El servidor se trata como un cuerpo puntual donde la temperatura se distribuye instantáneamente de manera uniforme (modelo concentrado). No toma en cuenta que el disipador o el silicio tendrán gradientes de temperatura internos distintos.
4. **Validaciones Lógicas en JS:** El código actualmente valida que los valores $T_1$ y $T_0$ sean mayores al ambiente. Si se ingresan valores invertidos (por ejemplo, el rack sí se está enfriando), el cálculo del logaritmo podría arrojar un `NaN` (Not a Number) para el tiempo de colapso, y el timer de alerta de colapso no funcionaría bajo ese contexto (pues la temperatura bajaría asintóticamente hacia $T_m$ en lugar de subir hacia $T_{crit}$).
