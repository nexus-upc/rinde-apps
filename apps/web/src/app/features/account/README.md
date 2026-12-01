# Cuenta y configuración

Formularios de perfil del usuario, cambio de contraseña y perfil de empresa enlazados al diálogo de ajustes (`layout/account-settings`). Responsable: Farid (`US08`, `US11`, `S4-28`, contrato `C7`).

| Acción | API por el gateway |
|---|---|
| Consultar perfil de la empresa actual | `GET /api/v1/tenants/current` |
| Actualizar razón social, teléfono y dirección (`ADMINISTRATOR`) | `PATCH /api/v1/tenants/current` |
| Actualizar nombre completo del usuario actual | `PATCH /api/v1/users/me` |
| Cambiar contraseña del usuario actual | `POST /api/v1/users/me/password` |
