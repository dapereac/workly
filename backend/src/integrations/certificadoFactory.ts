import PDFDocument from "pdfkit";
import QRCode from "qrcode";
import type { CertificateView } from "../services/certificateService";

export interface CertificadoGenerado {
  contentType: string;
  fileName: string;
  content: Buffer;
}

// Patrón GoF Factory Method (creacional): CertificadoFactory decide qué generador crear (PDF o JSON)
export interface GeneradorCertificado {
  generar(certificate: CertificateView): Promise<CertificadoGenerado>;
}

function formatDate(value: Date | string) {
  return new Date(value).toLocaleDateString("es-CO", {
    day: "numeric",
    month: "long",
    year: "numeric"
  });
}

class CertificadoPdf implements GeneradorCertificado {
  async generar(certificate: CertificateView): Promise<CertificadoGenerado> {
    const qrs = [
      { label: "Verificar autenticidad", url: certificate.verificationUrl },
      { label: "Repositorio de código", url: certificate.repositoryUrl }
    ];
    if (certificate.deploymentUrl) {
      qrs.push({ label: "Demostración técnica", url: certificate.deploymentUrl });
    }

    const doc = new PDFDocument({ size: "A4", layout: "landscape", margin: 40 });
    const chunks: Buffer[] = [];
    doc.on("data", (chunk: Buffer) => chunks.push(chunk));
    const finished = new Promise<Buffer>((resolve) => doc.on("end", () => resolve(Buffer.concat(chunks))));

    const width = doc.page.width;
    const height = doc.page.height;
    doc.rect(0, 0, width, height).fill("#14161f");
    doc.rect(20, 20, width - 40, height - 40).lineWidth(1).stroke("#2f5fe0");

    doc.fillColor("#9aa3d9").fontSize(11).text("CERTIFICADO DIGITAL DE EXPERIENCIA TÉCNICA - WORKLY", 50, 50);
    doc.fillColor("#ffffff").fontSize(12).text("Se certifica que", 50, 90);
    doc.fontSize(30).font("Helvetica-Bold").text(certificate.studentName.toUpperCase(), 50, 110, { width: 520 });
    doc.font("Helvetica").fontSize(12).fillColor("#c4c8de").text(certificate.studentUniversity, 50, doc.y + 4);

    doc.moveDown(1.2);
    doc.fillColor("#9aa3d9").fontSize(10).text("HA EJERCIDO EL ROL DE");
    doc.fillColor("#7dd3a0").fontSize(18).font("Helvetica-Bold").text(certificate.role.toUpperCase());
    doc.moveDown(0.6);
    doc.fillColor("#9aa3d9").font("Helvetica").fontSize(10).text("TIEMPO DE EXPERIENCIA ACREDITADA");
    doc.fillColor("#ffffff").fontSize(16).font("Helvetica-Bold").text(`${certificate.experienceMonths} meses`);
    doc.moveDown(0.6);
    doc.fillColor("#9aa3d9").font("Helvetica").fontSize(10).text("EN EL PROYECTO");
    doc.fillColor("#ffffff").fontSize(13).text(`${certificate.projectTitle} — ${certificate.organizationName}`, { width: 520 });
    if (certificate.evaluationScore) {
      doc.moveDown(0.4);
      doc.fillColor("#c4c8de").fontSize(11).text(`Calificación de la organización: ${certificate.evaluationScore} / 5`);
    }
    if (certificate.evaluationComment) {
      doc.moveDown(0.6);
      doc.fillColor("#9aa3d9").fontSize(10).text("TESTIMONIO DE LA ORGANIZACIÓN");
      doc.fillColor("#dfe2f0").font("Helvetica-Oblique").fontSize(11)
        .text(`"${certificate.evaluationComment}"`, { width: 500, height: 42, ellipsis: true });
      doc.font("Helvetica");
    }

    doc.strokeColor("#3b4160").moveTo(50, height - 175).lineTo(250, height - 175).stroke();
    doc.moveTo(300, height - 175).lineTo(500, height - 175).stroke();
    doc.fillColor("#ffffff").fontSize(10).text(certificate.organizationName, 50, height - 168, { width: 200 });
    doc.fillColor("#9aa3d9").fontSize(8).text("Organización cliente (firma digital)", 50, height - 155);
    doc.fillColor("#ffffff").fontSize(10).text("Workly - Del Aula al Mercado", 300, height - 168, { width: 200 });
    doc.fillColor("#9aa3d9").fontSize(8).text("Plataforma emisora", 300, height - 155);

    doc.fillColor("#c4c8de").fontSize(9);
    doc.text(`Emitido el ${formatDate(certificate.issuedAt)}  |  Estado: ${certificate.status}`, 50, height - 120);
    doc.text(`Código: ${certificate.qrCode}`, 50, height - 106);
    doc.text(`Hash SHA-256: ${certificate.hash}`, 50, height - 92, { width: 560 });
    doc.text(`Firma digital: ${certificate.signature.slice(0, 64)}...`, 50, height - 78, { width: 560 });

    const qrX = width - 200;
    let qrY = 50;
    for (const qr of qrs) {
      const image = await QRCode.toBuffer(qr.url, { margin: 1, width: 220 });
      doc.image(image, qrX, qrY, { width: 115 });
      doc.fillColor("#ffffff").fontSize(9).text(qr.label, qrX - 10, qrY + 119, { width: 135, align: "center" });
      qrY += 165;
    }

    if (certificate.status === "Revocado") {
      doc.fillColor("#e3453c").fontSize(40).font("Helvetica-Bold").text("REVOCADO", 0, height / 2 - 20, { align: "center" });
    }

    doc.end();
    return {
      contentType: "application/pdf",
      fileName: `certificado-${certificate.qrCode}.pdf`,
      content: await finished
    };
  }
}

class CertificadoJson implements GeneradorCertificado {
  async generar(certificate: CertificateView): Promise<CertificadoGenerado> {
    const data = {
      codigo: certificate.qrCode,
      estudiante: certificate.studentName,
      universidad: certificate.studentUniversity,
      rol: certificate.role,
      proyecto: certificate.projectTitle,
      organizacion: certificate.organizationName,
      mesesExperiencia: certificate.experienceMonths,
      calificacion: certificate.evaluationScore,
      repositorio: certificate.repositoryUrl,
      despliegue: certificate.deploymentUrl,
      estado: certificate.status,
      emitido: certificate.issuedAt,
      hash: certificate.hash,
      firma: certificate.signature,
      urlVerificacion: certificate.verificationUrl
    };
    return {
      contentType: "application/json",
      fileName: `certificado-${certificate.qrCode}.json`,
      content: Buffer.from(JSON.stringify(data, null, 2))
    };
  }
}

export class CertificadoFactory {
  static crear(formato: "pdf" | "json"): GeneradorCertificado {
    return formato === "json" ? new CertificadoJson() : new CertificadoPdf();
  }
}
