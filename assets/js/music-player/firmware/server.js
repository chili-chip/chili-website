// A pretend Jellyfin server for the sync. It lives in the page and knows only the calls of core/jellyfin.cpp.

const USER = 'a0000000000000000000000000000001';
const TOKEN = 'b0000000000000000000000000000001';
const LINK_POLLS = 2; // questions until someone "allows" the code

export class HomeServer {
  /** Settings of a player that is already linked. */
  static settings = { wifi_name: 'Home', server: 'http://jellyfin.home', server_token: TOKEN, server_user: USER };

  /** `albums`: [{ title, artist, cover, songs: [{ title, data }] }], with cover (JPEG) and data (Opus) as bytes. */
  constructor(albums) {
    this.covers = new Map();
    this.songs = new Map();
    this.albums = albums.map((album, a) => {
      const id = hex(0xa1b000 + a);
      this.covers.set(id, album.cover);
      const songs = album.songs.map((song, s) => {
        const songId = hex(0x500000 + a * 256 + s);
        this.songs.set(songId, song.data);
        return {
          Id: songId, Type: 'Audio', Name: song.title, Album: album.title, AlbumId: id, AlbumArtist: album.artist,
          Artists: [album.artist], Container: 'opus', IndexNumber: s + 1, UserData: { IsFavorite: false },
        };
      });
      return { Id: id, Name: album.title, songs };
    });
    this.polls = 0;
  }

  /** Bytes of an HTTP request to bytes of the answer. */
  answer(bytes) {
    const [method, target] = new TextDecoder().decode(bytes).split(' ', 2);
    const url = new URL(target, 'http://jellyfin.home');
    const body = this.#find(method, url.pathname, url.searchParams);
    const [status, type, data] = body instanceof Uint8Array
      ? ['200 OK', 'application/octet-stream', body]
      : body ? ['200 OK', 'application/json', new TextEncoder().encode(JSON.stringify(body))] : ['404 Not Found', 'text/plain', new Uint8Array()];
    const head = new TextEncoder().encode(`HTTP/1.1 ${status}\r\nContent-Type: ${type}\r\nContent-Length: ${data.length}\r\n\r\n`);
    const out = new Uint8Array(head.length + data.length);
    out.set(head);
    out.set(data, head.length);
    return out;
  }

  #find(method, path, query) {
    const [, id] = /^\/(?:Audio|Items|UserPlayedItems|UserFavoriteItems)\/([0-9a-f]+)/.exec(path) ?? [];
    if (path === '/QuickConnect/Initiate') return { Code: '482913', Secret: 'demo' };
    if (path === '/QuickConnect/Connect') return { Authenticated: ++this.polls % LINK_POLLS === 0 };
    if (path === '/Users/AuthenticateWithQuickConnect') return { AccessToken: TOKEN, User: { Id: USER } };
    if (path === '/Items') return page(this.#items(query), query);
    if (path.endsWith('/stream.ogg') || path.endsWith('/Download')) return this.songs.get(id);
    if (path.endsWith('/Images/Primary')) return this.covers.get(id);
    if (path.startsWith('/User')) { // a play or a heart
      this.albums.flatMap(({ songs }) => songs).filter((song) => song.Id === id && path.startsWith('/UserFavorite'))
        .forEach((song) => { song.UserData.IsFavorite = method === 'POST'; });
      return {};
    }
    return null;
  }

  #items(query) {
    if (query.get('includeItemTypes') === 'MusicAlbum') return this.albums.map(({ Id, Name }) => ({ Id, Name }));
    if (query.has('parentId')) return this.albums.find(({ Id }) => Id === query.get('parentId'))?.songs ?? [];
    return []; // no playlists
  }
}

const hex = (n) => n.toString(16).padStart(32, '0');

function page(items, query) {
  const start = Number(query.get('startIndex') ?? 0);
  return { Items: items.slice(start, start + Number(query.get('limit') ?? items.length)), TotalRecordCount: items.length };
}
