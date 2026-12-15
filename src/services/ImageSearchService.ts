export type SearchProvider = 'searxng' | 'wikipedia'

export interface SearchConfig {
    provider: SearchProvider
    searxngUrl: string
}

export interface ImageSearch {
    /** Returns image URLs, best match first. Throws an Error with a user-facing message on failure. */
    searchImages(query: string): Promise<string[]>
}

const MAX_RESULTS = 15
const THUMB_WIDTH = 1000

function normalizeUrl(value: unknown): string | null {
    if (typeof value !== 'string' || !value) return null
    const url = value.startsWith('//') ? `https:${value}` : value
    return /^https?:\/\//i.test(url) ? url : null
}

function uniqueUrls(values: unknown[]): string[] {
    const seen = new Set<string>()
    const out: string[] = []
    for (const value of values) {
        const url = normalizeUrl(value)
        if (url && !seen.has(url)) {
            seen.add(url)
            out.push(url)
        }
    }
    return out
}

/**
 * Self-hosted SearXNG instance. Requires `json` in `search.formats` and an
 * `Access-Control-Allow-Origin` header in `server.default_http_headers`.
 */
export class SearxngImageSearch implements ImageSearch {
    private readonly baseUrl: string

    constructor(baseUrl: string) {
        this.baseUrl = baseUrl.trim().replace(/\/+$/, '')
    }

    async searchImages(query: string): Promise<string[]> {
        if (!this.baseUrl) {
            throw new Error('Add your SearXNG server address in Settings.')
        }

        let url: URL
        try {
            url = new URL(`${this.baseUrl}/search`)
        } catch {
            throw new Error(`"${this.baseUrl}" isn't a valid address. It should look like http://192.168.1.10:8080.`)
        }
        url.search = new URLSearchParams({
            q: query,
            categories: 'images',
            format: 'json',
            safesearch: '1',
        }).toString()

        let response: Response
        try {
            response = await fetch(url, { headers: { Accept: 'application/json' } })
        } catch {
            if (window.location.protocol === 'https:' && url.protocol === 'http:') {
                throw new Error('This page is on HTTPS, so the browser blocks calls to an HTTP server. Open the app from your local network instead.')
            }
            throw new Error(`Couldn't reach SearXNG at ${this.baseUrl}. Check that the server is running and that CORS is turned on.`)
        }

        if (response.status === 403) {
            throw new Error('SearXNG refused the request. Add json to search.formats in its settings.yml.')
        }
        if (response.status === 429) {
            throw new Error('SearXNG is rate limiting requests. Turn off the limiter for local use, or wait a moment.')
        }
        if (!response.ok) {
            throw new Error(`SearXNG returned an error (${response.status}).`)
        }

        const data = await response.json()
        const results: any[] = Array.isArray(data?.results) ? data.results : []
        return uniqueUrls(results.map(r => r?.img_src)).slice(0, MAX_RESULTS)
    }
}

const WIKIPEDIA_API = 'https://en.wikipedia.org/w/api.php'
const COMMONS_API = 'https://commons.wikimedia.org/w/api.php'
const BITMAP_MIME = /^image\/(jpeg|png|webp|gif)$/

async function mediaWikiQuery(endpoint: string, params: Record<string, string>): Promise<any> {
    const url = new URL(endpoint)
    url.search = new URLSearchParams({
        action: 'query',
        format: 'json',
        formatversion: '2',
        origin: '*',
        ...params,
    }).toString()
    const response = await fetch(url)
    if (!response.ok) throw new Error(`Wikipedia returned an error (${response.status}).`)
    return response.json()
}

function bySearchRank(a: { index?: number }, b: { index?: number }) {
    return (a.index ?? 0) - (b.index ?? 0)
}

/**
 * Free, keyless search: the lead image of the best-matching Wikipedia
 * articles first, then matching photos from Wikimedia Commons.
 */
export class WikimediaImageSearch implements ImageSearch {
    async searchImages(query: string): Promise<string[]> {
        const [articles, commons] = await Promise.allSettled([
            this.articleImages(query),
            this.commonsImages(query),
        ])

        if (articles.status === 'rejected' && commons.status === 'rejected') {
            throw new Error("Couldn't reach Wikipedia. Check your internet connection.")
        }

        return uniqueUrls([
            ...(articles.status === 'fulfilled' ? articles.value : []),
            ...(commons.status === 'fulfilled' ? commons.value : []),
        ]).slice(0, MAX_RESULTS)
    }

    private async articleImages(query: string): Promise<string[]> {
        const data = await mediaWikiQuery(WIKIPEDIA_API, {
            generator: 'search',
            gsrsearch: query,
            gsrlimit: '4',
            prop: 'pageimages',
            piprop: 'thumbnail',
            pithumbsize: String(THUMB_WIDTH),
            pilicense: 'any',
            redirects: '1',
        })
        const pages: any[] = data?.query?.pages ?? []
        return pages.sort(bySearchRank).map(p => p?.thumbnail?.source)
    }

    private async commonsImages(query: string): Promise<string[]> {
        const data = await mediaWikiQuery(COMMONS_API, {
            generator: 'search',
            gsrsearch: `${query} filetype:bitmap`,
            gsrnamespace: '6',
            gsrlimit: '15',
            prop: 'imageinfo',
            iiprop: 'url|mime',
            iiurlwidth: String(THUMB_WIDTH),
        })
        const pages: any[] = data?.query?.pages ?? []
        return pages
            .sort(bySearchRank)
            .map(p => p?.imageinfo?.[0])
            .filter(info => info && BITMAP_MIME.test(info.mime))
            .map(info => info.thumburl ?? info.url)
    }
}

export function createImageSearch(config: SearchConfig): ImageSearch {
    return config.provider === 'searxng'
        ? new SearxngImageSearch(config.searxngUrl)
        : new WikimediaImageSearch()
}

export const providerLabels: Record<SearchProvider, string> = {
    searxng: 'SearXNG',
    wikipedia: 'Wikipedia',
}
