# Diseño del piloto del conductor

Modo Operate. El conductor consulta y ejecuta su viaje desde un teléfono. El piloto permite verificar cambios reales contra la web sin depender de una interfaz móvil completa.

La identidad usa la paleta piedra del lienzo de diseño: fondo blanco, superficies gris cálido y tinta casi negra para las acciones principales. La tipografía es DM Sans en pesos 400, 500 y 600. El acceso presenta una sola tarea; el listado muestra las rutas asignadas y el detalle reúne carga, fechas, estado y acciones. La configuración del servidor de prueba ocupa una sección secundaria del acceso.

Las tarjetas son superficies gris claro, sin borde ni sombra, con radio de 16 dp. Los botones son píldoras, y el principal tiene una altura mínima de 44 dp. La navegación inferior es una barra flotante en forma de píldora, con el destino activo en tinta y los demás en gris. Los colores de estado son verde para aprobado o sincronizado, ámbar para pendiente u observado y rojo para rechazo o error. Los controles táctiles son nativos, con insets de barras y teclado, y desplazamiento vertical para texto ampliado. Atrás vuelve del formulario al detalle y del detalle al listado; los cambios de estado requieren confirmación. La aplicación solo tiene esquema claro, porque el lienzo no define modo oscuro.

Los estados previstos son carga, lista vacía, rechazo del servidor, sesión vencida, operación pendiente y confirmación. No se presentan ubicaciones ni comprobantes ficticios como datos reales. El formulario de gastos declara que el sustento queda pendiente; conserva sus valores ante un rechazo y lleva el error a la vista.

Las comprobaciones iniciales se realizan en emulador. Un APK compilado no acredita pruebas en hardware físico ni validación con conductores. Las capturas se conservan por separado de las fuentes y las credenciales permanecen en archivos privados del backend.
