// Le serveur refuse toute requête de plus de 30 Mo (next.config.ts, Caddyfile)
// avec une page d'erreur : le navigateur bloque l'envoi avant, avec un message.
const MAX_TOTAL_BYTES = 25 * 1024 * 1024;

export function checkTotalFileSize(input: HTMLInputElement) {
  const total = Array.from(input.files ?? []).reduce((sum, f) => sum + f.size, 0);
  input.setCustomValidity(
    total > MAX_TOTAL_BYTES
      ? "25 Mo au maximum pour l'ensemble des fichiers : allégez-les ou envoyez-en moins."
      : ""
  );
  input.reportValidity();
}
