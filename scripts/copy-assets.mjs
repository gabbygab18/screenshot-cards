// Next leaves these two folders out of the standalone server; the desktop app needs them.
import { cpSync } from 'node:fs';
cpSync('public', '.next/standalone/public', { recursive: true });
cpSync('.next/static', '.next/standalone/.next/static', { recursive: true });
