import { useState } from 'react';
import { Check, Copy, Settings2 } from 'lucide-react';
import { copyToClipboard } from '../lib/utils';
import { Wordmark } from './Wordmark';

const ENV_EXAMPLE = 'VITE_API_URL="https://script.google.com/macros/s/YOUR_DEPLOYMENT_ID/exec"';

export function SetupScreen() {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    const ok = await copyToClipboard(ENV_EXAMPLE);
    if (ok) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <div className="min-h-screen bg-canvas flex flex-col justify-center px-4 py-10 sm:px-6">
      <div className="w-full max-w-xl mx-auto">
        <div className="mb-8 flex items-center justify-between">
          <Wordmark tone="dark" size="lg" />
          <div className="h-12 w-12 rounded-2xl bg-steel-soft text-steel flex items-center justify-center shrink-0">
            <Settings2 className="h-6 w-6" aria-hidden="true" />
          </div>
        </div>

        <main className="bg-surface rounded-[24px] p-6 sm:p-8 shadow-(--shadow-card)">
          <h1 className="text-xl sm:text-2xl font-bold text-ink text-balance">
            Connect your backend URL
          </h1>
          <p className="mt-2 text-sm sm:text-[15px] leading-relaxed text-ink-secondary">
            Campus Lost &amp; Found reads and writes live data through your deployed Google Apps
            Script web app. Add <code className="font-mono text-xs bg-steel-soft text-steel-ink px-1.5 py-0.5 rounded-md">VITE_API_URL</code> to continue.
          </p>

          <ol className="mt-6 space-y-3 text-sm text-ink-secondary list-decimal list-inside">
            <li>Deploy your existing <span className="font-medium text-ink">Code.gs</span> as a Web app (Execute as: Me, Access: Anyone).</li>
            <li>Copy the deployment URL ending in <span className="font-mono text-xs text-ink">/exec</span>.</li>
            <li>Set <span className="font-medium text-ink">VITE_API_URL</span> in your <span className="font-mono text-xs text-ink">.env</span> file (local) or Vercel Project Environment Variables.</li>
            <li>Restart or redeploy the app.</li>
          </ol>

          <div className="mt-6 rounded-2xl bg-canvas p-4 flex flex-col sm:flex-row sm:items-center gap-3">
            <code className="text-xs font-mono text-steel-ink break-all flex-1">
              {ENV_EXAMPLE}
            </code>
            <button
              type="button"
              onClick={handleCopy}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-steel text-white text-xs font-semibold hover:bg-steel-dark transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {copied ? (
                <>
                  <Check className="h-4 w-4" aria-hidden="true" />
                  Copied
                </>
              ) : (
                <>
                  <Copy className="h-4 w-4" aria-hidden="true" />
                  Copy line
                </>
              )}
            </button>
          </div>
        </main>
      </div>
    </div>
  );
}
