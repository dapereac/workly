import { z } from "zod";

export function useSpanishErrors() {
  z.setErrorMap((issue, ctx) => {
    switch (issue.code) {
      case z.ZodIssueCode.invalid_type:
        return { message: issue.received === "undefined" ? "Es obligatorio" : "Tipo de dato inválido" };
      case z.ZodIssueCode.too_small:
        if (issue.type === "string") return { message: `Debe tener al menos ${issue.minimum} caracteres` };
        if (issue.type === "array") return { message: `Debe tener al menos ${issue.minimum} elemento(s)` };
        return { message: `Debe ser mayor o igual a ${issue.minimum}` };
      case z.ZodIssueCode.too_big:
        if (issue.type === "string") return { message: `Debe tener máximo ${issue.maximum} caracteres` };
        if (issue.type === "array") return { message: `Debe tener máximo ${issue.maximum} elementos` };
        return { message: `Debe ser menor o igual a ${issue.maximum}` };
      case z.ZodIssueCode.invalid_string:
        if (issue.validation === "email") return { message: "Correo electrónico inválido" };
        if (issue.validation === "url") return { message: "Debe ser una URL válida (https://...)" };
        return { message: "Formato inválido" };
      case z.ZodIssueCode.invalid_enum_value:
        return { message: `Valor no permitido. Opciones: ${issue.options.join(", ")}` };
      default:
        return { message: ctx.defaultError };
    }
  });
}
