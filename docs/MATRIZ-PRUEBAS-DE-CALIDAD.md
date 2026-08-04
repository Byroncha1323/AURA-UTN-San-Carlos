# Matriz de pruebas de calidad de AURA

Este documento resume qué se comprobó, qué riesgo cubre y cuál es el resultado esperado. La suite automatizada se ejecuta con `npm run test:all`.

| Área | Prueba | Riesgo que evita | Resultado esperado |
|---|---|---|---|
| Calendario | Fecha real en formato ISO | Fechas imposibles o dañadas | Se rechazan valores como 2026-02-30 |
| Calendario | Hora inicial menor que la final | Reservas con duración negativa | El formulario explica el error y no envía |
| Calendario | Cierres institucionales y domingos | Reservar en días no laborables | El día aparece bloqueado con su motivo |
| Disponibilidad | Cruce con asignaciones | Doble ocupación por una clase fija | El aula ocupada no se ofrece |
| Disponibilidad | Cruce con préstamos | Dos reservas para el mismo espacio | La API responde conflicto y conserva los datos |
| Interfaz | Lista inicial de 12 aulas | Congelamiento al dibujar listas grandes | La pantalla responde y permite mostrar más |
| Interfaz | Calendario e inventario unificados | Navegación confusa o duplicada | Ambos aparecen en “Reservas y Aulas” |
| Interfaz | Botones laterales con `type="button"` | Enviar por accidente un formulario abierto | El menú navega sin guardar ni validar datos ajenos |
| Documentos | Lista imprimible | PDF con botones o menús innecesarios | Se imprime únicamente título, fecha y tabla filtrada |
| Interfaz | Barrera de errores de React | Pantalla blanca ante un fallo inesperado | Se muestra una recuperación con botón de recarga |
| Validación | Arrobas, comillas, etiquetas y emoji | Caída por caracteres especiales | Se guardan como texto; nunca se ejecutan como código |
| Validación | Tipos incorrectos y texto mayor a 500 | Datos corruptos o abuso del formulario | La API responde 422 sin detenerse |
| Capa 8 / formularios | Campos vacíos o caracteres no permitidos | La persona no sabe qué corregir | El aviso aparece encima del dato, indica la regla y aporta un ejemplo |
| Seguridad | Propiedades de prototipo | Contaminación de objetos de JavaScript | Se eliminan `__proto__`, `prototype` y `constructor` |
| Seguridad | Objetos con más de 20 niveles | Agotamiento de pila o memoria | La solicitud se rechaza de forma controlada |
| Seguridad | Autenticación y roles | Acceso a módulos no autorizados | Se responde 401 o 403 según corresponda |
| Seguridad | Dependencias frontend y API | `npm audit --omit=dev` en ambos paquetes | 0 vulnerabilidades conocidas |
| Capa 8 / horarios | Cruce de recesos | Se intenta reservar 11:00–13:30 | Interfaz, API y SQL rechazan el rango |
| Capa 8 / horarios | Límites oficiales | Se usan 08:00–11:30, 13:00–17:00 y 18:00–21:30 | Los tres bloques completos son aceptados |
| Seguridad | Limitación de solicitudes | Abuso repetitivo de inicio de sesión/API | El servidor limita intentos excesivos |
| Carga | 50 lecturas simultáneas | Caída ante solicitudes concurrentes | Todas responden sin detener el servidor |
| Rendimiento | Filtrado de 5 000 aulas | Bloqueo por volumen de información | El cálculo puro termina correctamente |
| Calidad | ESLint | Errores y malas prácticas detectables | Cero advertencias y cero errores |
| Calidad | Auditor de comentarios | Funciones sin explicación para mantenimiento | Todas las funciones declaradas tienen comentario inmediato |
| Entrega | Compilación Vite | Código que funciona solo en desarrollo | Se genera `dist` para producción |

## Prueba de “capa 8” o uso humano

La interfaz guía a la persona en cuatro pasos numerados: día, horario/sede, aula y confirmación. Las horas se eligen de listas de medias horas dentro de una sola jornada; los botones imposibles se desactivan, cada error se explica junto al flujo, una selección incompatible se limpia automáticamente y el envío queda bloqueado mientras está en progreso para impedir dobles clics.

## Resultado de la última ejecución

- ESLint: aprobado.
- Compilación de producción: aprobada.
- Pruebas automatizadas: 52 de 52 aprobadas.
- Auditoría de dependencias frontend y servidor: 0 vulnerabilidades conocidas.
- Resultado general: sin errores detectados en la suite.
