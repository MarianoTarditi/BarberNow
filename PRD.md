# 💈 PRD - Sistema de Turnos para Peluquería

## 1. Problema

Actualmente la peluquería gestiona turnos de forma manual (WhatsApp, llamadas o en persona), lo que genera:

* Doble reserva de horarios
* Pérdida de tiempo organizando agenda
* Falta de visibilidad de disponibilidad
* Mala experiencia para el cliente

---

## 2. Objetivo

Crear una página web donde los clientes puedan:

* Ver disponibilidad en tiempo real
* Reservar turnos de forma simple
* Recibir confirmación automática

Y donde la peluquería pueda:

* Gestionar su agenda fácilmente
* Reducir errores humanos
* Ahorrar tiempo operativo

---

## 3. Usuarios

### 👤 Cliente

* Persona que quiere reservar un turno

### 👨‍💼 Administrador (peluquero/a)

* Gestiona horarios, servicios y turnos

---

## 4. Funcionalidades

### Para clientes:

* Ver calendario con horarios disponibles
* Seleccionar servicio (corte, barba, etc.)
* Elegir día y hora
* Ingresar nombre y contacto
* Confirmar turno
* Recibir confirmación (email o WhatsApp)

### Para administrador:

* Ver todos los turnos
* Crear / bloquear horarios
* Editar o cancelar turnos
* Definir servicios (duración y precio)
* Configurar horarios laborales

---

## 5. Casos de uso

### Caso 1: Reservar turno

1. Cliente entra a la web
2. Selecciona servicio
3. Ve disponibilidad
4. Elige horario
5. Completa datos
6. Confirma turno

### Caso 2: Gestión de agenda

1. Admin entra al panel
2. Visualiza calendario
3. Ajusta disponibilidad
4. Cancela o modifica turnos

---

## 6. Requisitos técnicos

### Frontend:

* Web responsive (mobile primero)
* React / Next.js (recomendado)

### Backend:

* API REST
* Node.js / Express (o similar)

### Base de datos:

* PostgreSQL o MongoDB

### Integraciones:

* WhatsApp API (opcional)
* Email (confirmaciones)

---

## 7. Métricas de éxito

* % de turnos reservados online
* Reducción de mensajes manuales
* Tasa de cancelación
* Cantidad de clientes nuevos

---

## 8. Fuera de alcance (MVP)

* Pagos online
* App móvil nativa
* Sistema multi-sucursal
* Sistema de fidelización

---

## 9. UX / Consideraciones clave

* Flujo de reserva en menos de 1 minuto
* Interfaz simple (tipo calendario claro)
* Evitar registro obligatorio
* Confirmación inmediata

---

## 10. Riesgos

* Usuarios que no completan la reserva
* Turnos no asistidos (no-shows)
* Dependencia de WhatsApp/email

---

## 11. Futuras mejoras

* Pagos online
* Recordatorios automáticos
* Sistema de clientes frecuentes
* Panel de estadísticas
* Multi peluqueros

---
