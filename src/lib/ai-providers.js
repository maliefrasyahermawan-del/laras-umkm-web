/** Penyedia AI yang didukung, semuanya memakai format OpenAI Chat Completions. */
export const AI = {
  opendesign: { nama: 'Open Design', url: 'https://amr-link.open-design.ai/v1', kunci: 'https://open-design.ai/help/cloud-api/' },
  opencode: { nama: 'OpenCode', url: 'https://opencode.ai/inference/openai/v1', daftar: 'https://opencode.ai/inference/v1/models', kunci: 'https://opencode.ai/docs/zen' },
  commandcode: { nama: 'Command Code', url: 'https://api.commandcode.ai/provider/v1', sesi: 'CommandCode-Session-Id', kunci: 'https://commandcode.ai/docs/provider-api' },
}
/** Pilihan di Pengaturan, semuanya hemat dan menerima gambar. Nama persisnya di tiap penyedia dicocokkan oleh pilihModel. */
export const MODEL = [
  ['deepseek-v4.1-flash', 'DeepSeek V4.1 Flash'], ['gpt-6-luna', 'GPT-6 Luna'], ['muse-ember-1.1', 'Muse Ember 1.1'], ['muse-ember', 'Muse Ember'],
  ['minimax-m3.1-flash', 'MiniMax M3.1 Flash'], ['mimo-v2.6-flash', 'MiMo V2.6 Flash'], ['glm-5.3-flash', 'GLM 5.3 Flash'],
]
export const NALAR = [['low', 'Rendah, paling hemat'], ['medium', 'Sedang'], ['high', 'Tinggi'], ['', 'Ikuti bawaan model']]

/** Penyedia bisa menamai model yang sama dengan sedikit berbeda. Pilih yang persis, lalu yang hanya beda nomor rilis, lalu eco. Varian lain bisa lebih mahal, jadi tidak dipilihkan. */
export function pilihModel(mau, ada) {
  const n = (s) => s.toLowerCase().replace(/^.*\//, '').replace(/[^a-z0-9]/g, '')
  const sisa = (m) => (n(m).startsWith(n(mau)) ? n(m).slice(n(mau).length) : '?')
  return ada.find((m) => m === mau) ?? ada.find((m) => sisa(m) === '') ?? ada.find((m) => /^\d+$/.test(sisa(m))) ?? ada.find((m) => sisa(m) === 'eco') ?? null
}
