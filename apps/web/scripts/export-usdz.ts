import { TOPICS, getRealisticVariants } from '@osonfan/shared';

type WritableFile = { write(blob: Blob): Promise<void>; close(): Promise<void> };
type ExportDirectory = {
  getDirectoryHandle(name: string, options: { create: true }): Promise<ExportDirectory>;
  getFileHandle(name: string, options: { create: true }): Promise<{ createWritable(): Promise<WritableFile> }>;
};
type ExportViewer = HTMLElement & { src: string; prepareUSDZ(): Promise<string> };
const browser = window as Window & {
  showDirectoryPicker?: (options: { mode: 'readwrite' }) => Promise<ExportDirectory>;
  ModelViewerElement?: { dracoDecoderLocation: string };
};
const status = document.querySelector<HTMLPreElement>('#status')!;
const button = document.querySelector<HTMLButtonElement>('#export')!;
const urls = new Set(TOPICS.flatMap((topic) => [topic.model.url, ...getRealisticVariants(topic.slug).map((variant) => variant.url)]));

async function exportModel(src: string, root: ExportDirectory) {
  const viewer = document.createElement('model-viewer') as unknown as ExportViewer;
  viewer.setAttribute('loading', 'eager');
  viewer.setAttribute('reveal', 'manual');
  viewer.setAttribute('ar-placement', 'floor');
  viewer.setAttribute('ar-usdz-max-texture-size', '1024');
  viewer.style.cssText = 'position:absolute;width:1px;height:1px;opacity:0';
  viewer.src = src;
  let objectUrl: string | undefined;
  try {
    objectUrl = await new Promise((resolve, reject) => {
      viewer.addEventListener('before-render', () => void viewer.prepareUSDZ().then(resolve, reject), { once: true });
      viewer.addEventListener('error', () => reject(new Error(src)), { once: true });
      document.body.append(viewer);
    });
    if (!objectUrl) throw new Error(src);
    const blob = await (await fetch(objectUrl)).blob();
    const path = src.replace(/^\/models\//, '').replace(/\.glb$/, '.usdz').split('/');
    const filename = path.pop()!;
    let directory = root;
    for (const segment of path) directory = await directory.getDirectoryHandle(segment, { create: true });
    const output = await (await directory.getFileHandle(filename, { create: true })).createWritable();
    await output.write(blob);
    await output.close();
  } finally {
    if (objectUrl) URL.revokeObjectURL(objectUrl);
    viewer.remove();
  }
}

button.addEventListener('click', () => {
  void (async () => {
    if (!browser.showDirectoryPicker) throw new Error('Eksport uchun Chromium yoki Google Chrome brauzerini ishlating.');
    const directory = await browser.showDirectoryPicker({ mode: 'readwrite' });
    button.disabled = true;
    browser.ModelViewerElement = { dracoDecoderLocation: new URL('/draco/', location.origin).href };
    await import('@google/model-viewer');
    let count = 0;
    for (const url of urls) {
      await exportModel(url, directory);
      status.textContent = `${++count} / ${urls.size} · ${url}`;
    }
  })().catch((error: unknown) => {
    status.textContent = error instanceof Error ? error.message : 'Eksport yakunlanmadi.';
  }).finally(() => { button.disabled = false; });
});
