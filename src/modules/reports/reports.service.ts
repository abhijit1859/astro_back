import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Report } from '../../common/database/schemas/report.schema';
import { Kundali } from '../../common/database/schemas/kundali.schema';
import { AiService } from '../ai/ai.service';
import * as puppeteer from 'puppeteer';
import * as fs from 'fs';
import * as path from 'path';

function formatMarkdownToHtml(markdown: string): string {
  if (!markdown) return '';
  
  // Format bold first (works for headers as well)
  const formatted = markdown.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
  
  const lines = formatted.split('\n');
  let inList = false;
  const processedLines = [];

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) {
      if (inList) {
        processedLines.push('</ul>');
        inList = false;
      }
      processedLines.push('<br/>');
      continue;
    }

    // Headers
    if (trimmed.startsWith('#')) {
      if (inList) {
        processedLines.push('</ul>');
        inList = false;
      }
      const match = trimmed.match(/^(#+)\s*(.*)$/);
      if (match) {
        const level = match[1].length;
        const text = match[2];
        processedLines.push(`<h${level + 1} style="color: #c9a84c; margin-top: 15px; margin-bottom: 5px;">${text}</h${level + 1}>`);
        continue;
      }
    }

    // List items
    if (trimmed.startsWith('-') || trimmed.startsWith('*') || trimmed.startsWith('•')) {
      if (!inList) {
        processedLines.push('<ul style="padding-left: 20px; margin-top: 5px; margin-bottom: 5px;">');
        inList = true;
      }
      const text = trimmed.replace(/^[-*•]\s*/, '');
      processedLines.push(`<li style="margin-bottom: 3px;">${text}</li>`);
      continue;
    }

    // Standard paragraph line
    if (inList) {
      processedLines.push('</ul>');
      inList = false;
    }
    processedLines.push(`<p style="margin-top: 5px; margin-bottom: 5px;">${trimmed}</p>`);
  }

  if (inList) {
    processedLines.push('</ul>');
  }

  return processedLines.join('\n');
}

@Injectable()
export class ReportsService {
  private readonly logger = new Logger(ReportsService.name);

  constructor(
    @InjectModel(Report.name) private reportModel: Model<Report>,
    @InjectModel(Kundali.name) private kundaliModel: Model<Kundali>,
    private aiService: AiService,
  ) {}

  async requestReport(userId: string, type: string, referenceId: string) {
    const report = await this.reportModel.create({
      userId,
      type: type as any,
      referenceId,
      status: 'QUEUED',
    });

    // Fire-and-forget async processing
    this.processReport(report._id.toString()).catch((err) =>
      this.logger.error(`Report processing failed after retries: ${report._id}`, err),
    );

    return { success: true, data: report };
  }

  async getReports(userId: string) {
    const reports = await this.reportModel.find({ userId }).sort({ createdAt: -1 }).exec();
    return { success: true, data: reports };
  }

  async getReport(userId: string, id: string) {
    const report = await this.reportModel.findOne({ _id: id, userId }).exec();
    if (!report) throw new NotFoundException('Report not found');
    return { success: true, data: report };
  }

  getReportPdfPath(reportId: string): string {
    return path.join(process.cwd(), 'temp', `${reportId}.pdf`);
  }

  private async generatePdfFromHtml(htmlContent: string, outputPath: string): Promise<number> {
    const browser = await puppeteer.launch({
      headless: true,
      args: ['--no-sandbox', '--disable-setuid-sandbox'],
    });

    try {
      const page = await browser.newPage();
      await page.setContent(htmlContent, { waitUntil: 'networkidle0' });

      const pdfBuffer = await page.pdf({
        format: 'A4',
        printBackground: true,
        margin: {
          top: '30px',
          bottom: '30px',
          left: '30px',
          right: '30px',
        },
      });

      fs.writeFileSync(outputPath, pdfBuffer);

      // Rough estimation of pages
      const pageCount = Math.max(1, Math.ceil(htmlContent.length / 3000));
      return pageCount;
    } finally {
      await browser.close();
    }
  }

  private async processReport(reportId: string, maxAttempts = 3) {
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        this.logger.log(`Processing report: ${reportId} (attempt ${attempt}/${maxAttempts})`);

        await this.reportModel.findByIdAndUpdate(reportId, { status: 'PROCESSING' }).exec();

        const report = await this.reportModel.findById(reportId).exec();
        if (!report) throw new NotFoundException('Report not found');

        const tempDir = path.join(process.cwd(), 'temp');
        if (!fs.existsSync(tempDir)) {
          fs.mkdirSync(tempDir, { recursive: true });
        }
        const outputPath = this.getReportPdfPath(reportId);

        let htmlContent = '';
        let pageCount = 1;

        const typeStr = String(report.type);
        if (typeStr === 'FULL_KUNDALI' || typeStr === 'KUNDALI') {
          const kundali = await this.kundaliModel
            .findById(report.referenceId)
            .populate('birthProfileId')
            .exec();
          if (!kundali) throw new NotFoundException('Kundali not found');
          const profile = (kundali.birthProfileId as any) || {};

          let aiInterpretation = 'Interpretation is being generated...';
          try {
            const interpretationText = await this.aiService.getOrGenerateInterpretation(
              report.referenceId,
            );
            if (interpretationText) {
              aiInterpretation = interpretationText;
            }
          } catch (err) {
            this.logger.error(`Failed to get interpretation: ${(err as any).message}`);
          }

          let planetsHtml = '';
          if (Array.isArray(kundali.chartData?.planets)) {
            for (const p of kundali.chartData.planets) {
              planetsHtml += `
                <tr>
                  <td><strong>${p.planet}</strong></td>
                  <td>${p.sign}</td>
                  <td>House ${p.house}</td>
                  <td>${p.degree?.toFixed(2)}°</td>
                  <td>${p.nakshatra || 'N/A'}</td>
                  <td>${p.nakshatraLord || 'N/A'}</td>
                </tr>
              `;
            }
          }

          let yogasHtml = '';
          if (Array.isArray(kundali.yogas) && kundali.yogas.length > 0) {
            for (const y of kundali.yogas) {
              const badgeClass = y.type === 'BENEFIC' ? 'badge-benefic' : 'badge-malefic';
              yogasHtml += `
                <div style="margin-bottom: 12px; border-left: 3px solid #c9a84c; padding-left: 10px;">
                  <div style="font-weight: 600; font-size: 15px; display: flex; align-items: center; gap: 8px;">
                    ${y.name}
                    <span class="badge ${badgeClass}">${y.type}</span>
                    <span style="font-size: 11px; color: #6b7280; font-weight: normal;">(Strength: ${y.strength})</span>
                  </div>
                  <div style="font-size: 13px; color: #4b5563; margin-top: 4px;">${y.description}</div>
                </div>
              `;
            }
          } else {
            yogasHtml = '<p style="color: #6b7280; font-size: 13px;">No major yogas detected.</p>';
          }

          let doshasHtml = '';
          if (Array.isArray(kundali.doshas) && kundali.doshas.length > 0) {
            for (const d of kundali.doshas) {
              if (!d.isPresent) continue;
              doshasHtml += `
                <div style="margin-bottom: 12px; border-left: 3px solid #ef4444; padding-left: 10px;">
                  <div style="font-weight: 600; font-size: 15px;">
                    ${d.name} <span class="badge badge-malefic">${d.severity} Severity</span>
                  </div>
                  <div style="font-size: 13px; color: #4b5563; margin-top: 4px;">${d.description}</div>
                  ${
                    d.remedies?.length > 0
                      ? `
                    <div style="font-size: 12px; color: #b45309; margin-top: 6px; font-weight: 500;">
                      Remedies: ${d.remedies.join(', ')}
                    </div>
                  `
                      : ''
                  }
                </div>
              `;
            }
            if (!doshasHtml) {
              doshasHtml =
                '<p style="color: #10b981; font-size: 13px; font-weight: 500;">No significant doshas detected in your chart.</p>';
            }
          } else {
            doshasHtml = '<p style="color: #6b7280; font-size: 13px;">No doshas detected.</p>';
          }

          htmlContent = `
            <!DOCTYPE html>
            <html>
            <head>
            <meta charset="utf-8">
            <title>Vyaasa Kundali Report</title>
            <style>
              body {
                font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif;
                color: #1a1a1a;
                background-color: #fdfbf7;
                margin: 0;
                padding: 40px;
              }
              .header {
                text-align: center;
                border-bottom: 2px solid #c9a84c;
                padding-bottom: 20px;
                margin-bottom: 30px;
              }
              .logo {
                font-size: 32px;
                font-weight: bold;
                color: #c9a84c;
                text-transform: uppercase;
                letter-spacing: 2px;
              }
              .subtitle {
                font-size: 14px;
                color: #6b7280;
                margin-top: 5px;
              }
              .title {
                font-size: 24px;
                color: #111827;
                margin-top: 15px;
                font-weight: 600;
              }
              .section {
                margin-bottom: 30px;
                background: #ffffff;
                border: 1px solid #e5e7eb;
                border-radius: 12px;
                padding: 20px;
                box-shadow: 0 1px 3px rgba(0,0,0,0.05);
              }
              .section-title {
                font-size: 18px;
                color: #c9a84c;
                border-bottom: 1px solid #f3f4f6;
                padding-bottom: 10px;
                margin-top: 0;
                margin-bottom: 15px;
                font-weight: 600;
              }
              .grid {
                display: grid;
                grid-template-columns: 1fr 1fr;
                gap: 15px;
              }
              .grid-item {
                font-size: 14px;
              }
              .label {
                color: #6b7280;
                font-weight: 500;
              }
              .value {
                color: #111827;
                font-weight: bold;
                margin-left: 5px;
              }
              table {
                width: 100%;
                border-collapse: collapse;
                margin-top: 10px;
              }
              th, td {
                padding: 10px 12px;
                text-align: left;
                font-size: 13px;
                border-bottom: 1px solid #f3f4f6;
              }
              th {
                background-color: #f9fafb;
                color: #4b5563;
                font-weight: 600;
              }
              tr:hover {
                background-color: #fcfbf9;
              }
              .badge {
                display: inline-block;
                padding: 2px 8px;
                border-radius: 4px;
                font-size: 11px;
                font-weight: bold;
                text-transform: uppercase;
              }
              .badge-benefic {
                background-color: #d1fae5;
                color: #065f46;
              }
              .badge-malefic {
                background-color: #fee2e2;
                color: #991b1b;
              }
              .interpretation {
                font-size: 14px;
                line-height: 1.6;
                color: #374151;
              }
            </style>
            </head>
            <body>
              <div class="header">
                <div class="logo">Vyaasa</div>
                <div class="subtitle">Your Vedic Astrology Companion</div>
                <div class="title">Personalized Janam Kundali Report</div>
              </div>

              <div class="section">
                <div class="section-title">Birth Details</div>
                <div class="grid">
                  <div class="grid-item"><span class="label">Name:</span><span class="value">${profile.name || 'N/A'}</span></div>
                  <div class="grid-item"><span class="label">Gender:</span><span class="value">${profile.gender || 'N/A'}</span></div>
                  <div class="grid-item"><span class="label">Date of Birth:</span><span class="value">${profile.dateOfBirth ? new Date(profile.dateOfBirth).toLocaleDateString() : 'N/A'}</span></div>
                  <div class="grid-item"><span class="label">Time of Birth:</span><span class="value">${profile.timeOfBirth || 'N/A'}</span></div>
                  <div class="grid-item"><span class="label">Place of Birth:</span><span class="value">${profile.placeOfBirth || 'N/A'}</span></div>
                  <div class="grid-item"><span class="label">Coordinates:</span><span class="value">${profile.latitude !== undefined ? profile.latitude.toFixed(4) : '0'}° N, ${profile.longitude !== undefined ? profile.longitude.toFixed(4) : '0'}° E</span></div>
                </div>
              </div>

              <div class="section">
                <div class="section-title">Ascendant (Lagna) Details</div>
                <div class="grid">
                  <div class="grid-item"><span class="label">Ascendant Sign:</span><span class="value">${kundali.chartData?.ascendant?.sign || 'N/A'}</span></div>
                  <div class="grid-item"><span class="label">Ascendant Degree:</span><span class="value">${kundali.chartData?.ascendant?.degree !== undefined ? kundali.chartData.ascendant.degree.toFixed(2) : '0'}°</span></div>
                </div>
              </div>

              <div class="section">
                <div class="section-title">Planetary Positions</div>
                <table>
                  <thead>
                    <tr>
                      <th>Planet</th>
                      <th>Sign</th>
                      <th>House</th>
                      <th>Degree</th>
                      <th>Nakshatra</th>
                      <th>Lord</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${planetsHtml}
                  </tbody>
                </table>
              </div>

              <div class="section">
                <div class="section-title">Yogas (Auspicious Combinations)</div>
                ${yogasHtml}
              </div>

              <div class="section">
                <div class="section-title">Doshas (Inauspicious Combinations)</div>
                ${doshasHtml}
              </div>

              <div class="section">
                <div class="section-title">AI Astrological Analysis & Interpretation</div>
                <div class="interpretation">${formatMarkdownToHtml(aiInterpretation)}</div>
              </div>
            </body>
            </html>
          `;
        } else {
          // Fallback report for compatibility/horoscope
          htmlContent = `
            <!DOCTYPE html>
            <html>
            <head>
            <meta charset="utf-8">
            <title>Vyaasa Report</title>
            <style>
              body {
                font-family: Arial, sans-serif;
                padding: 40px;
                background-color: #fdfbf7;
              }
              .header {
                text-align: center;
                border-bottom: 2px solid #c9a84c;
                padding-bottom: 20px;
                margin-bottom: 30px;
              }
              .logo {
                font-size: 32px;
                color: #c9a84c;
                font-weight: bold;
              }
              .section {
                background: white;
                border-radius: 12px;
                padding: 20px;
                border: 1px solid #e5e7eb;
              }
            </style>
            </head>
            <body>
              <div class="header">
                <div class="logo">Vyaasa</div>
                <h2>${report.type.replace(/_/g, ' ')} Report</h2>
              </div>
              <div class="section">
                <p>Report ID: ${reportId}</p>
                <p>Reference ID: ${report.referenceId}</p>
                <p>Status: Completed successfully</p>
                <p>This report has been compiled and is ready for your review.</p>
              </div>
            </body>
            </html>
          `;
        }

        pageCount = await this.generatePdfFromHtml(htmlContent, outputPath);

        const serverUrl = process.env.EXPO_PUBLIC_API_URL || 'http://localhost:3001';
        const downloadUrl = `${serverUrl}/api/v1/reports/${reportId}/pdf`;

        await this.reportModel
          .findByIdAndUpdate(reportId, {
            status: 'COMPLETED',
            downloadUrl,
            pageCount,
            completedAt: new Date(),
          })
          .exec();

        this.logger.log(`Report completed: ${reportId}`);
        return;
      } catch (error) {
        this.logger.error(`Report attempt ${attempt} failed: ${reportId}`, error);
        if (attempt < maxAttempts) {
          await new Promise((r) => setTimeout(r, 5000));
        } else {
          await this.reportModel
            .findByIdAndUpdate(reportId, { status: 'FAILED', error: String(error) })
            .exec();
        }
      }
    }
  }
}
