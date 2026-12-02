export class AppError extends Error {
  readonly statusCode: number;
  readonly code: string;
  readonly details?: unknown;

  constructor(statusCode: number, code: string, message: string, details?: unknown) {
    super(message);
    this.name = "AppError";
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }

  static badRequest(message: string, details?: unknown) {
    return new AppError(400, "BAD_REQUEST", message, details);
  }

  static unauthorized(message = "No autenticado") {
    return new AppError(401, "UNAUTHORIZED", message);
  }

  static forbidden(message = "No tiene permisos para realizar esta acción") {
    return new AppError(403, "FORBIDDEN", message);
  }

  static notFound(message = "Recurso no encontrado") {
    return new AppError(404, "NOT_FOUND", message);
  }

  static conflict(message: string, details?: unknown) {
    return new AppError(409, "CONFLICT", message, details);
  }

  static validation(message = "Datos inválidos", details?: unknown) {
    return new AppError(422, "VALIDATION_ERROR", message, details);
  }

  static unprocessable(message: string, details?: unknown) {
    return new AppError(422, "UNPROCESSABLE_ENTITY", message, details);
  }

  static internal(message = "Error interno del servidor") {
    return new AppError(500, "INTERNAL_ERROR", message);
  }
}
