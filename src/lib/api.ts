export const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001';

// fetch vers l'API avec le JWT de la session. Si le serveur répond 401
// (token absent ou expiré), la session est vidée et l'utilisateur renvoyé vers /login.
export async function apiFetch(path: string, init: RequestInit = {}): Promise<Response> {
  const headers = new Headers(init.headers);
  const token = typeof window === 'undefined' ? null : sessionStorage.getItem('userToken');
  if (token) headers.set('Authorization', `Bearer ${token}`);

  const res = await fetch(`${API_URL}${path}`, { ...init, headers });

  if (res.status === 401 && token && typeof window !== 'undefined') {
    for (const key of ['userToken', 'userRole', 'userName']) sessionStorage.removeItem(key);
    window.location.href = '/login';
  }
  return res;
}

// Télécharge un fichier protégé (ex. PDF) : un simple <a href> n'envoie pas le token.
export async function downloadFile(path: string, filename: string): Promise<void> {
  const res = await apiFetch(path);
  if (!res.ok) throw new Error(`Téléchargement impossible (${res.status})`);
  // Le serveur propose un nom de fichier parlant (formulaire, client, numéro) : on le préfère.
  const disposition = res.headers.get('Content-Disposition') ?? '';
  const serverName = /filename="?([^";]+)"?/i.exec(disposition)?.[1];
  const url = URL.createObjectURL(await res.blob());
  const a = document.createElement('a');
  a.href = url;
  a.download = serverName || filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  // Révoquer tout de suite peut annuler le téléchargement (Firefox) : on laisse le temps au navigateur.
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
