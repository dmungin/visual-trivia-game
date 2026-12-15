# Family Trivia - Visual Trivia Game

A customizable, visual trivia game application built with Vue 3 and TypeScript. Perfect for family gatherings, parties, and events.

## Features

-   **Visual Questions**: rounds consist of images (e.g., "Name this famous person").
-   **Flexible Game Setup**:
    -   Configure number of rounds (1-20).
    -   Set pictures per round (1-60).
    -   Adjust time per round (in minutes).
    -   Choose a theme (Classic or Christmas).
-   **Image Curator**:
    -   Find images by name using your own self-hosted [SearXNG](https://docs.searxng.org/) server, or Wikipedia/Wikimedia Commons with no setup.
    -   Local file upload support.
    -   Cache management: "Previously Found" suggestions for quick Game creation.
    -   Batch search: Enter a list of names and find images automatically.
-   **Round Assignment**:
    -   Drag-and-drop interface to organize images into rounds.
    -   Auto-fill functionality.
    -   Save and Load game configurations.
-   **Game Board**:
    -   Full-screen immersive display (98vw width usage).
    -   Built-in countdown timer with visual alerts.
    -   "Show Answers" toggle for the host.
    -   Overlay states for "Ready" and "Time's Up".
-   **Results & Answer Key**:
    -   Game summary screen with all images and names.
    -   Printable answer key view for the gamemaster.

### Images

#### Game Creation

<img width="537" height="674" alt="Image" src="https://github.com/user-attachments/assets/1b98e3e5-bae8-4a2a-b56f-b9ffd0e618f6" />

#### API Keys Dialog

<img width="520" height="540" alt="Image" src="https://github.com/user-attachments/assets/f815119d-6d92-4c2f-a853-152a42ddbc8a" />

#### Image Curator

<img width="1683" height="802" alt="Image" src="https://github.com/user-attachments/assets/2d954dcb-a79f-4578-849d-413ef212c770" />


<img width="1660" height="897" alt="Image" src="https://github.com/user-attachments/assets/ed9489db-018a-4726-bd1e-2a64b5a964a6" />

#### Round Assignment

<img width="1859" height="882" alt="Image" src="https://github.com/user-attachments/assets/b58e9cd2-a11d-41f6-9fc0-8f2428bf4464" />

#### Game Board
<img width="1876" height="784" alt="Image" src="https://github.com/user-attachments/assets/fa0bfbe7-4d5d-4193-a776-945fa78f2d40" />

#### Answer Board
<img width="1857" height="898" alt="Image" src="https://github.com/user-attachments/assets/1c30e18b-f3ce-4e7f-9254-1f506f943cab" />

#### Printable Answer Key
<img width="1850" height="824" alt="Image" src="https://github.com/user-attachments/assets/35912f4f-7868-4c4e-98d6-cea65285b7b3" />

## Tech Stack

-   **Vue 3** (Composition API, `<script setup>`)
-   **TypeScript** for type safety.
-   **Vite** for fast development and building.
-   **Pinia** for state management (Game settings, current session, persistence).
-   **Vue Router** for application navigation.
-   **CSS Variables** for easy theming.

## Installation

1.  **Clone the repository**:
    ```bash
    git clone https://github.com/dmungin/visual-trivia-game.git
    cd visual-trivia-game
    ```

2.  **Install dependencies**:
    ```bash
    npm install
    ```

## Image search

Google's Custom Search JSON API is closed to new customers and shuts down on January 1, 2027, so the app no longer uses it. Pick a source under **Image search** on the setup screen:

| Source | Setup | Best for |
|---|---|---|
| **Your SearXNG server** | Self-hosted (see below) | Anything. It searches Bing, Google, Brave, Wikimedia and more. |
| **Wikipedia** | None | Well-known people, characters and places. |

Both are free. Your choice is saved in the browser's local storage.

### Setting up SearXNG (for example on Unraid)

1. Install **SearXNG** from Community Apps, or run the official image:
   ```bash
   docker run -d --name searxng -p 8080:8080 \
     -v /mnt/user/appdata/searxng:/etc/searxng \
     docker.io/searxng/searxng:latest
   ```
2. Edit `settings.yml` in the config folder (`/mnt/user/appdata/searxng/settings.yml`). Make sure these keys are set:
   ```yaml
   use_default_settings: true

   server:
     secret_key: "change-me-to-a-long-random-string"   # openssl rand -hex 32
     limiter: false          # fine for a server only your LAN can reach
     default_http_headers:
       Access-Control-Allow-Origin: "*"   # lets the app call SearXNG from the browser

   search:
     safe_search: 1
     formats:
       - html
       - json                # the app needs JSON results
   ```
3. Restart the container, then open `http://<server-ip>:8080/search?q=test&format=json`. You should see JSON, not a 403 error.
4. In the app, open **Image search**, choose **Your SearXNG server**, enter `http://<server-ip>:8080`, and press **Test connection**.

You can also set a default address for local builds in `.env`:

```env
VITE_SEARXNG_URL=http://192.168.1.10:8080
```

### HTTPS and local servers

Browsers block an HTTPS page from calling a plain-HTTP server. The GitHub Pages build is served over HTTPS, so it can only use Wikipedia, or a SearXNG instance that has its own HTTPS address. To use a LAN-only SearXNG server, run the app from your local network too (`npm run dev -- --host`, or serve the `dist/` folder from any web server on your LAN).

## Usage

### Development
Run the local development server:
```bash
npm run dev
```
Open `http://localhost:5173` in your browser.

### Building for Production
Build the optimized static files:
```bash
npm run build
```
The output will be in the `dist/` directory, ready to serve.

## How to Play

1.  **Setup**: Enter the number of rounds, images per round, and timer duration. Select a theme.
2.  **Curate**:
    -   Enter names of people/items you want to include (comma-separated).
    -   Click "Find pictures" to fetch results.
    -   Select the best image for each person.
    -   Or, click "Previously Found" items to reuse cached images.
3.  **Assign**:
    -   Drag and drop the selected images into specific rounds.
    -   Save your game configuration for later if desired.
4.  **Play**:
    -   Start the game!
    -   The timer counts down.
    -   When round is over, the host can reveal answers on screen or check the printed key.
    -   Proceed to the next round until finished.

## Contributing

1.  Fork the repository.
2.  Create your feature branch (`git checkout -b feature/AmazingFeature`).
3.  Commit your changes (`git commit -m 'Add some AmazingFeature'`).
4.  Push to the branch (`git push origin feature/AmazingFeature`).
5.  Open a Pull Request.

## License

Distributed under the MIT License. See `LICENSE` for more information.
