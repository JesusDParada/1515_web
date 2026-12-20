/**
 * @fileoverview Pipeline OOP de optimización de renders arquitectónicos para web.
 * Procesa las carpetas originales ("Renders para insta" y "Renders 2") hacia
 * variantes WebP optimizadas (full y miniatura) sin modificar los archivos fuente.
 * Incluye extracción automática de fotogramas HD desde "sixxta panama.mp4".
 */

import { execFile } from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import sharp from 'sharp';

const execFileAsync = promisify(execFile);

/**
 * Representa una tarea individual de conversión de un render fuente hacia WebP.
 */
class RenderConversionJob {
  /**
   * @param {{ sourcePath: string; slug: string; project: string; originalLabel: string }} params
   */
  constructor({ sourcePath, slug, project, originalLabel }) {
    this.sourcePath = sourcePath;
    this.slug = slug;
    this.project = project;
    this.originalLabel = originalLabel;
  }
}

/**
 * Extrae fotogramas clave en alta definición desde el recorrido de video MP4
 * utilizando WPF MediaPlayer nativo de Windows sin requerir dependencias externas.
 */
class VideoFrameExtractor {
  /**
   * @param {string} videoPath Ruta absoluta al archivo MP4.
   * @param {readonly { slug: string; seconds: number }[]} keyframes Tiempos curados a capturar.
   */
  constructor(videoPath, keyframes) {
    this.videoPath = videoPath;
    this.keyframes = keyframes;
  }

  /**
   * Genera los PNG temporales en disco y devuelve la lista de RenderConversionJob.
   * @param {string} tempDir Directorio temporal para fotogramas intermedios.
   * @returns {Promise<RenderConversionJob[]>}
   */
  async extractJobs(tempDir) {
    try {
      await fs.access(this.videoPath);
    } catch {
      console.warn(`[1515 Optimizer] Video no encontrado: ${this.videoPath}`);
      return [];
    }

    await fs.mkdir(tempDir, { recursive: true });

    const pairsLiteral = this.keyframes
      .map((kf) => `@{ Slug='${kf.slug}'; Sec=${kf.seconds} }`)
      .join(', ');

    const psScript = `
Add-Type -AssemblyName PresentationCore, PresentationFramework, WindowsBase
$mp = New-Object System.Windows.Media.MediaPlayer
$mp.Volume = 0
$mp.ScrubbingEnabled = $true
$mp.Open([Uri]${JSON.stringify(this.videoPath)})
$mp.Play()
$wait = 0
while (($mp.NaturalVideoWidth -eq 0 -or -not $mp.NaturalDuration.HasTimeSpan) -and $wait -lt 50) {
  Start-Sleep -Milliseconds 150
  [System.Windows.Threading.Dispatcher]::CurrentDispatcher.Invoke([Action]{}, [System.Windows.Threading.DispatcherPriority]::Background)
  $wait++
}
$mp.Pause()
if ($mp.NaturalVideoWidth -le 0) {
  $mp.Close()
  throw 'No se pudo decodificar el video MP4.'
}
$w = $mp.NaturalVideoWidth
$h = $mp.NaturalVideoHeight
$frames = @(${pairsLiteral})
foreach ($item in $frames) {
  $mp.Position = [TimeSpan]::FromSeconds($item.Sec)
  Start-Sleep -Milliseconds 480
  [System.Windows.Threading.Dispatcher]::CurrentDispatcher.Invoke([Action]{}, [System.Windows.Threading.DispatcherPriority]::Background)
  $dv = New-Object System.Windows.Media.DrawingVisual
  $dc = $dv.RenderOpen()
  $dc.DrawVideo($mp, (New-Object System.Windows.Rect(0, 0, $w, $h)))
  $dc.Close()
  $rtb = New-Object System.Windows.Media.Imaging.RenderTargetBitmap($w, $h, 96, 96, [System.Windows.Media.PixelFormats]::Pbgra32)
  $rtb.Render($dv)
  $enc = New-Object System.Windows.Media.Imaging.PngBitmapEncoder
  $enc.Frames.Add([System.Windows.Media.Imaging.BitmapFrame]::Create($rtb))
  $outFile = Join-Path ${JSON.stringify(tempDir)} ($item.Slug + '.png')
  $fs = [System.IO.File]::OpenWrite($outFile)
  $enc.Save($fs)
  $fs.Close()
}
$mp.Close()
`;

    await execFileAsync('powershell.exe', ['-NoProfile', '-Command', psScript], {
      maxBuffer: 1024 * 1024 * 4,
    });

    return this.keyframes.map(
      (kf) =>
        new RenderConversionJob({
          sourcePath: path.join(tempDir, `${kf.slug}.png`),
          slug: kf.slug,
          project: 'sixxta-panama',
          originalLabel: `sixxta panama.mp4 @${kf.seconds}s`,
        })
    );
  }
}

/**
 * Orquestador orientado a objetos que compila el catálogo curado de renders
 * desde todas las carpetas fuente hacia public/renders/{full,thumb}.
 */
class RenderAssetOptimizer {
  /**
   * @param {{
   *   sourceRoot: string;
   *   projectRoot: string;
   *   outputFullDir: string;
   *   outputThumbDir: string;
   *   manifestPath: string;
   * }} config
   */
  constructor(config) {
    this.sourceRoot = config.sourceRoot;
    this.projectRoot = config.projectRoot;
    this.outputFullDir = config.outputFullDir;
    this.outputThumbDir = config.outputThumbDir;
    this.manifestPath = config.manifestPath;
  }

  /**
   * Limpia y prepara los directorios de salida para no dejar archivos huérfanos.
   */
  async resetOutputDirectories() {
    await Promise.all([
      fs.rm(this.outputFullDir, { recursive: true, force: true }),
      fs.rm(this.outputThumbDir, { recursive: true, force: true }),
    ]);
    await Promise.all([
      fs.mkdir(this.outputFullDir, { recursive: true }),
      fs.mkdir(this.outputThumbDir, { recursive: true }),
    ]);
  }

  /**
   * Construye la lista curada de trabajos de conversión para los 8 proyectos.
   * @param {string} tempVideoDir
   * @returns {Promise<RenderConversionJob[]>}
   */
  async buildCuratedJobs(tempVideoDir) {
    const r1 = path.join(this.sourceRoot, 'Renders para insta');
    const r2 = path.join(this.sourceRoot, 'Renders 2');

    /** @type {Array<{ dir: string; file: string; slug: string; project: string }>} */
    const curatedSpecs = [
      // 01. ESSEN (16 renders)
      ...Array.from({ length: 16 }, (_, idx) => {
        const num = idx + 1;
        return {
          dir: r1,
          file: `essen ${num}.png`,
          slug: `essen-${String(num).padStart(2, '0')}`,
          project: 'essen',
        };
      }),

      // 02. CASA BRUNÉ (18 renders arquitectónicos clave)
      ...[
        { file: '24.png', slug: 'brune-24' },
        { file: '1.png', slug: 'brune-01' },
        { file: '3.png', slug: 'brune-03' },
        { file: '5.png', slug: 'brune-05' },
        { file: '6.png', slug: 'brune-06' },
        { file: '8.png', slug: 'brune-08' },
        { file: '9.png', slug: 'brune-09' },
        { file: '10.png', slug: 'brune-10' },
        { file: '11.png', slug: 'brune-11' },
        { file: '14.png', slug: 'brune-14' },
        { file: '16.png', slug: 'brune-16' },
        { file: '17.png', slug: 'brune-17' },
        { file: '18.png', slug: 'brune-18' },
        { file: '19.png', slug: 'brune-19' },
        { file: '21.png', slug: 'brune-21' },
        { file: '22.png', slug: 'brune-22' },
        { file: '23.png', slug: 'brune-23' },
        { file: 'C8.png', slug: 'brune-c8' },
      ].map((item) => ({
        dir: path.join(r2, 'RENDERS Brune'),
        file: item.file,
        slug: item.slug,
        project: 'casa-brune',
      })),

      // 03. SNEYCO (Fusión curada Showroom + Industrial: solo las vistas más amplias y completas)
      ...[
        { file: 'sneyco 5.png', slug: 'sneyco-05' },
        { file: 'showroom1.png', slug: 'showroom-01' },
        { file: 'shorwoom 3.png', slug: 'showroom-03' },
        { file: 'showroom 4.png', slug: 'showroom-04' },
        { file: 'showroom 6.png', slug: 'showroom-06' },
        { file: 'showroom 7.png', slug: 'showroom-07' },
        { file: 'sneyco 6.png', slug: 'sneyco-06' },
        { file: 'sneyco 7.png', slug: 'sneyco-07' },
      ].map((item) => ({
        dir: r1,
        file: item.file,
        slug: item.slug,
        project: 'sneyco',
      })),

      // 05. BEST BARRE STUDIO (7 renders distintos; se excluye Image_9 por ser idéntico a Scene 1_1)
      ...[
        { file: 'Scene 4_1.png', slug: 'bestbarre-01' },
        { file: 'Scene 1_1.png', slug: 'bestbarre-02' },
        { file: 'Scene 3_1.png', slug: 'bestbarre-03' },
        { file: 'Image_13.png', slug: 'bestbarre-04' },
        { file: 'Image_14.png', slug: 'bestbarre-05' },
        { file: 'Image_15.png', slug: 'bestbarre-06' },
        { file: 'Scene 5.png', slug: 'bestbarre-07' },
      ].map((item) => ({
        dir: path.join(r2, 'RENDERSFINALES Best Barre'),
        file: item.file,
        slug: item.slug,
        project: 'best-barre',
      })),

      // 06. CONSULTORIO QUO (9 renders curados sin duplicados de cámara)
      ...[
        { file: 'R1.png', slug: 'quo-01' },
        { file: 'R2.png', slug: 'quo-02' },
        { file: 'R3.png', slug: 'quo-03' },
        { file: 'R5.png', slug: 'quo-05' },
        { file: 'r6.png', slug: 'quo-06' },
        { file: 'r7.png', slug: 'quo-07' },
        { file: 'R8.png', slug: 'quo-08' },
        { file: 'R9.png', slug: 'quo-09' },
        { file: 'R12.png', slug: 'quo-12' },
      ].map((item) => ({
        dir: path.join(r2, 'renders Consultorio Quo'),
        file: item.file,
        slug: item.slug,
        project: 'consultorio-quo',
      })),

      // 07. ManGuuT (7 renders)
      ...Array.from({ length: 7 }, (_, idx) => {
        const num = idx + 1;
        return {
          dir: r1,
          file: `manguut ${num}.png`,
          slug: `manguut-${String(num).padStart(2, '0')}`,
          project: 'manguut',
        };
      }),

      // 08. AGOSTINO COFFEE (3 renders)
      ...[
        { file: '1.png', slug: 'agostino-01' },
        { file: '003.png', slug: 'agostino-02' },
        { file: 'Escena 6.png', slug: 'agostino-03' },
      ].map((item) => ({
        dir: path.join(r2, 'Agostino renders'),
        file: item.file,
        slug: item.slug,
        project: 'agostino-coffee',
      })),
    ];

    const imageJobs = curatedSpecs.map(
      (spec) =>
        new RenderConversionJob({
          sourcePath: path.join(spec.dir, spec.file),
          slug: spec.slug,
          project: spec.project,
          originalLabel: spec.file,
        })
    );

    // 04. SIXXTA PANAMÁ (7 fotogramas HD extraídos del recorrido MP4)
    const videoExtractor = new VideoFrameExtractor(path.join(r2, 'sixxta panama.mp4'), [
      { slug: 'sixxta-01', seconds: 6 },
      { slug: 'sixxta-02', seconds: 18 },
      { slug: 'sixxta-03', seconds: 32 },
      { slug: 'sixxta-05', seconds: 64 },
      { slug: 'sixxta-06', seconds: 80 },
      { slug: 'sixxta-07', seconds: 96 },
      { slug: 'sixxta-08', seconds: 104 },
    ]);

    const videoJobs = await videoExtractor.extractJobs(tempVideoDir);

    return [...imageJobs, ...videoJobs];
  }

  /**
   * Optimiza un render hacia formato WebP full (hasta 1600px en panorámicos, 1440px en verticales)
   * y miniatura (480px) para precarga instantánea.
   * @param {RenderConversionJob} job
   */
  async processJob(job) {
    const fullTarget = path.join(this.outputFullDir, `${job.slug}.webp`);
    const thumbTarget = path.join(this.outputThumbDir, `${job.slug}.webp`);

    const sourceMeta = await sharp(job.sourcePath).metadata();
    const isLandscape = (sourceMeta.width ?? 0) > (sourceMeta.height ?? 0);
    const maxFullWidth = isLandscape ? 1600 : 1440;

    const fullInfo = await sharp(job.sourcePath)
      .resize({ width: maxFullWidth, withoutEnlargement: true })
      .webp({ quality: 83, effort: 4 })
      .toFile(fullTarget);

    const thumbInfo = await sharp(job.sourcePath)
      .resize({ width: 480, withoutEnlargement: true })
      .webp({ quality: 78, effort: 4 })
      .toFile(thumbTarget);

    return {
      slug: job.slug,
      project: job.project,
      original: job.originalLabel,
      width: fullInfo.width,
      height: fullInfo.height,
      sourceWidth: sourceMeta.width ?? fullInfo.width,
      sourceHeight: sourceMeta.height ?? fullInfo.height,
      fullBytes: fullInfo.size,
      thumbBytes: thumbInfo.size,
      fullUrl: `/renders/full/${job.slug}.webp`,
      thumbUrl: `/renders/thumb/${job.slug}.webp`,
    };
  }

  /**
   * Ejecuta el pipeline completo y genera el manifiesto JSON de activos.
   */
  async run() {
    const startedAt = Date.now();
    const tempVideoDir = await fs.mkdtemp(path.join(os.tmpdir(), '1515-sixxta-'));

    try {
      await this.resetOutputDirectories();
      const jobs = await this.buildCuratedJobs(tempVideoDir);

      console.log(`[1515 Optimizer] Procesando ${jobs.length} renders de 8 proyectos...`);

      const results = [];
      const batchSize = 6;
      for (let i = 0; i < jobs.length; i += batchSize) {
        const batch = jobs.slice(i, i + batchSize);
        const batchResults = await Promise.all(batch.map((job) => this.processJob(job)));
        results.push(...batchResults);
      }

      await fs.writeFile(this.manifestPath, JSON.stringify(results, null, 2), 'utf8');

      const totalFullMB = (
        results.reduce((acc, item) => acc + item.fullBytes, 0) /
        (1024 * 1024)
      ).toFixed(2);
      const totalThumbMB = (
        results.reduce((acc, item) => acc + item.thumbBytes, 0) /
        (1024 * 1024)
      ).toFixed(2);
      const elapsedSec = ((Date.now() - startedAt) / 1000).toFixed(1);

      console.log(
        `[1515 Optimizer] Listo en ${elapsedSec}s: ${results.length} renders -> Full ${totalFullMB} MB, Thumbs ${totalThumbMB} MB.`
      );
    } finally {
      await fs.rm(tempVideoDir, { recursive: true, force: true });
    }
  }
}

const projectRoot = process.cwd();
const sourceRoot = path.resolve(projectRoot, '..', '..');
const optimizer = new RenderAssetOptimizer({
  sourceRoot,
  projectRoot,
  outputFullDir: path.join(projectRoot, 'public', 'renders', 'full'),
  outputThumbDir: path.join(projectRoot, 'public', 'renders', 'thumb'),
  manifestPath: path.join(projectRoot, 'public', 'renders', 'manifest.json'),
});

optimizer.run().catch((error) => {
  console.error('[1515 Optimizer] Error procesando renders:', error);
  process.exit(1);
});
