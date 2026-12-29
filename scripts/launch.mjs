import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const checkOnly = process.argv.includes('--check');
const noOpen = checkOnly || process.argv.includes('--no-open');
const defaultUrl = 'http://127.0.0.1:5173/';
const gameTitle = '<title>星霧魔法學園 · 鯊鯊的第一堂課</title>';

function isOurPage(html) {
  return html.includes(gameTitle) && html.includes('/src/main.js');
}

async function fetchPage(url) {
  const response = await fetch(url, { signal: AbortSignal.timeout(2500) });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.text();
}

function openBrowser(url) {
  // The URL is generated locally; no user-supplied shell text is interpolated.
  const child = process.platform === 'win32'
    ? spawn('cmd.exe', ['/d', '/s', '/c', `start "" "${url}"`], { stdio: 'ignore', windowsHide: true })
    : spawn(process.platform === 'darwin' ? 'open' : 'xdg-open', [url], { stdio: 'ignore' });
  child.on('error', () => console.log(`請手動用瀏覽器開啟：${url}`));
  child.unref();
}

function installDependencies() {
  const npmScript = [
    path.join(path.dirname(process.execPath), 'node_modules/npm/bin/npm-cli.js'),
    path.resolve(path.dirname(process.execPath), '../node_modules/npm/bin/npm-cli.js'),
  ].find(existsSync);
  const command = existsSync(path.join(root, 'package-lock.json')) ? 'ci' : 'install';
  console.log('首次啟動：正在安裝遊戲套件，請稍候（需要網路）…');
  return new Promise((resolve, reject) => {
    const child = npmScript
      ? spawn(process.execPath, [npmScript, command], { cwd: root, stdio: 'inherit', windowsHide: true })
      : process.platform === 'win32'
        ? spawn('cmd.exe', ['/d', '/s', '/c', `npm.cmd ${command}`], { cwd: root, stdio: 'inherit', windowsHide: true })
        : spawn('npm', [command], { cwd: root, stdio: 'inherit' });
    child.on('error', reject);
    child.on('exit', (code) => code === 0 ? resolve() : reject(new Error('套件安裝失敗，請確認 Node.js 與網路連線，再重新啟動。')));
  });
}

let server;
async function main() {
  console.log('\n  ✦ 星霧魔法學園 · 鯊鯊的第一堂課\n');
  try {
    if (isOurPage(await fetchPage(defaultUrl))) {
      console.log(`遊戲已經在執行：${defaultUrl}`);
      if (!noOpen) openBrowser(defaultUrl);
      if (checkOnly) console.log('啟動檢查通過，沿用現有遊戲，未停止既有服務。');
      return;
    }
  } catch { /* No existing game: start our own local server. */ }

  if (!existsSync(path.join(root, 'node_modules/vite/package.json')) || !existsSync(path.join(root, 'node_modules/phaser/package.json'))) {
    await installDependencies();
  }
  const { createServer } = await import('vite');
  server = await createServer({
    root,
    server: { host: '127.0.0.1', port: 5173, strictPort: false, open: false },
  });
  await server.listen();
  const url = server.resolvedUrls?.local?.[0];
  if (!url || !isOurPage(await fetchPage(url))) throw new Error('遊戲頁面未成功載入，請重新啟動。');

  if (checkOnly) {
    console.log(`啟動檢查通過：${url}`);
    await server.close();
    server = undefined;
    console.log('檢查用服務已關閉。');
    return;
  }
  console.log(`遊戲已準備好：${url}`);
  console.log('\n正在開啟瀏覽器。若未自動開啟，請把上面的網址貼到瀏覽器。');
  console.log('遊玩期間請保留這個視窗；關閉視窗或按 Ctrl+C 可停止本機遊戲。');
  console.log('\n操作：A / D 或方向鍵移動，Q 對話，W 課堂手冊，Esc 關閉；校區地圖以方向鍵選點。\n');
  if (!noOpen) openBrowser(url);
  const stop = async () => {
    await server?.close();
    process.exit(0);
  };
  process.once('SIGINT', stop);
  process.once('SIGTERM', stop);
}

main().catch(async (error) => {
  console.error(`\n無法啟動遊戲：${error.message}`);
  await server?.close().catch(() => {});
  process.exitCode = 1;
});
