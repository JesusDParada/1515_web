/**
 * @fileoverview Servicio de precarga inteligente de renders WebP.
 * Evita parpadeos y garantiza transiciones instantáneas a 60 FPS decodificando
 * las imágenes antes de activar el cross-fade entre capas.
 */

export class ImagePreloader {
  private readonly cache = new Map<string, Promise<void>>();

  /**
   * Precarga y decodifica una imagen en memoria, reutilizando promesas previas.
   */
  public preload(url: string): Promise<void> {
    if (!url) return Promise.resolve();

    const existing = this.cache.get(url);
    if (existing) return existing;

    const promise = new Promise<void>((resolve) => {
      const img = new Image();
      img.decoding = 'async';
      img.src = url;

      const finish = () => resolve();

      if (typeof img.decode === 'function') {
        img.decode().then(finish).catch(() => {
          if (img.complete) finish();
          else {
            img.onload = finish;
            img.onerror = finish;
          }
        });
      } else {
        img.onload = finish;
        img.onerror = finish;
      }
    });

    this.cache.set(url, promise);
    return promise;
  }

  /**
   * Precarga un lote de URLs en paralelo sin bloquear el hilo principal.
   */
  public preloadBatch(urls: readonly string[]): Promise<void[]> {
    return Promise.all(urls.map((url) => this.preload(url)));
  }
}
