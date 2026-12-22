import net from 'net';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

function loadDotEnv(filePath) {
  const vars = {};
  if (!fs.existsSync(filePath)) return vars;
  const content = fs.readFileSync(filePath, 'utf8');
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eq = line.indexOf('=');
    if (eq <= 0) continue;
    const key = line.slice(0, eq).trim();
    let val = line.slice(eq + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    vars[key] = val;
  }
  return vars;
}

const fileEnv = {
  ...loadDotEnv(path.join(rootDir, 'server', '.env')),
  ...loadDotEnv(path.join(rootDir, '.env')),
};

const apiPort = Number(process.env.PORT || fileEnv.PORT || 4000);
const clientPort = Number(process.env.CLIENT_PORT || fileEnv.CLIENT_PORT || 5173);

function canBind(port, host) {
  return new Promise((resolve) => {
    const tester = net.createServer();
    let settled = false;
    const finish = (free) => {
      if (settled) return;
      settled = true;
      resolve(free);
    };
    tester.once('error', (err) => {
      if (err.code === 'EADDRINUSE' || err.code === 'EACCES') finish(false);
      else finish(true); // ignore unsupported host family (e.g. IPv6 disabled)
    });
    tester.once('listening', () => {
      tester.close(() => finish(true));
    });
    if (host) tester.listen(port, host);
    else tester.listen(port);
  });
}

async function isPortInUse(port) {
  const [freeDefault, freeIpv4, freeIpv6] = await Promise.all([
    canBind(port),
    canBind(port, '127.0.0.1'),
    canBind(port, '::1'),
  ]);
  return !freeDefault || !freeIpv4 || !freeIpv6;
}

async function isDesignForgeRunning(port) {
  try {
    const res = await fetch(`http://localhost:${port}/api/health`, {
      signal: AbortSignal.timeout(2000),
      headers: { Connection: 'close' },
    });
    if (!res.ok) return false;
    const data = await res.json();
    return data?.service === 'DesignForge API';
  } catch {
    return false;
  }
}

async function main() {
  const [apiBusy, clientBusy] = await Promise.all([
    isPortInUse(apiPort),
    isPortInUse(clientPort),
  ]);

  if (!apiBusy && !clientBusy) {
    console.log(`[dev-check] Ports ${apiPort} (API) and ${clientPort} (Client) are free. Starting DesignForge...`);
    process.exitCode = 0;
    return;
  }

  console.error('\n[dev-check] Port conflict detected — preventing duplicate server startup:\n');

  if (apiBusy) {
    const alreadyOurs = await isDesignForgeRunning(apiPort);
    if (alreadyOurs) {
      console.error(`  • Port ${apiPort} is already running DesignForge API (http://localhost:${apiPort}/api/health).`);
    } else {
      console.error(`  • Port ${apiPort} is occupied by another process (not verified as DesignForge API).`);
    }
  }

  if (clientBusy) {
    console.error(`  • Port ${clientPort} is already in use (likely an existing Vite dev server or another app).`);
  }

  console.error('\nHow to proceed safely (without killing unrelated apps):');
  console.error(`  1. If DesignForge is already running, just open http://localhost:${clientPort}`);
  console.error('  2. To restart the existing DesignForge instance, stop the terminal running `npm run dev` with Ctrl+C.');
  console.error('  3. Or run on different ports by setting PORT and CLIENT_PORT in .env (e.g. PORT=4001 and CLIENT_PORT=5174).\n');
  process.exitCode = 1;
}

main();
