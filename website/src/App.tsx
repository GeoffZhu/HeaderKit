"use client";

import { useState, type ReactNode } from "react";

const STORE_URL =
  "https://chromewebstore.google.com/detail/headerkit/mhnehchffjhnjjkbpfdgdnphkepcgdkb";
const GITHUB_URL = "https://github.com/GeoffZhu/HeaderKit";
const CLI_URL = "https://www.npmjs.com/package/headerkit";
const ASSET = import.meta.env.BASE_URL;
const asset = (file: string) => `${ASSET}${file}?v=20260724c`;

const ArrowIcon = () => (
  <svg viewBox="0 0 20 20" aria-hidden="true">
    <path d="M4 10h11M11 6l4 4-4 4" />
  </svg>
);

const CheckIcon = () => (
  <svg viewBox="0 0 20 20" aria-hidden="true">
    <path d="m4 10 4 4 8-8" />
  </svg>
);

const HeaderKitLogo = ({ className = "" }: { className?: string }) => (
  <img
    className={`headerkit-logo ${className}`}
    src={asset("headerkit-logo.png")}
    alt=""
    aria-hidden="true"
  />
);

const ExternalLink = ({
  href,
  className,
  children,
}: {
  href: string;
  className?: string;
  children: ReactNode;
}) => (
  <a className={className} href={href} target="_blank" rel="noreferrer">
    {children}
  </a>
);

const features = [
  {
    index: "01",
    kicker: "ORGANIZE",
    title: "Profiles that match how you work.",
    description:
      "Group rules into named, color-coded profiles. Toggle them independently, or run multiple profiles at the same time.",
    visual: (
      <div className="profile-visual" aria-hidden="true">
        <div className="mini-profile mini-profile--active">
          <span className="mini-profile__icon">1</span>
          <span><strong>Local API</strong><small>4 rules active</small></span>
          <i />
        </div>
        <div className="mini-profile">
          <span className="mini-profile__icon mini-profile__icon--yellow">2</span>
          <span><strong>CORS test</strong><small>2 rules</small></span>
          <i />
        </div>
        <div className="mini-profile">
          <span className="mini-profile__icon mini-profile__icon--lime">3</span>
          <span><strong>Staging</strong><small>6 rules</small></span>
          <i />
        </div>
      </div>
    ),
  },
  {
    index: "02",
    kicker: "INTERCEPT",
    title: "Four rule types. One clean interface.",
    description:
      "Set, append, or remove request and response headers. Edit cookies. Redirect whole URLs or use regex capture groups.",
    visual: (
      <div className="rule-type-visual" aria-hidden="true">
        <span><b>↑</b> Request header</span>
        <span><b>↓</b> Response header</span>
        <span><b>◔</b> Cookie</span>
        <span><b>↳</b> Redirect</span>
      </div>
    ),
  },
  {
    index: "03",
    kicker: "TARGET",
    title: "Precise filters, not broad side effects.",
    description:
      "Match by URL, wildcard or regex. Include or exclude. Then narrow the rule to a tab, window, or browser resource type.",
    visual: (
      <div className="filter-visual" aria-hidden="true">
        <span className="filter-visual__label">URL MATCHES</span>
        <code>*.example.com/api/*</code>
        <div>
          <span>Tab: Current</span><span>Type: XHR</span><span>Mode: Include</span>
        </div>
      </div>
    ),
  },
  {
    index: "04",
    kicker: "CONTROL",
    title: "Pause at the right level.",
    description:
      "A global pause, per-profile toggles, and per-rule switches make state obvious. Rules compile only when all three are enabled.",
    visual: (
      <div className="switch-visual" aria-hidden="true">
        <div><span>Extension</span><i className="switch-on"><b /></i></div>
        <div><span>Local API profile</span><i className="switch-on"><b /></i></div>
        <div><span>x-debug-mode rule</span><i className="switch-on"><b /></i></div>
      </div>
    ),
  },
  {
    index: "05",
    kicker: "MOVE",
    title: "Bring your configuration with you.",
    description:
      "Export and import HeaderKit JSON, or bring existing profiles over from ModHeader without rebuilding every rule.",
    visual: (
      <div className="transfer-visual" aria-hidden="true">
        <span>⇩<small>Export JSON</small></span>
        <i>→</i>
        <span>⇧<small>Import profile</small></span>
      </div>
    ),
  },
  {
    index: "06",
    kicker: "SEE",
    title: "The same UI, wherever you need it.",
    description:
      "Work from the toolbar popup or open HeaderKit in a full browser tab. The toolbar badge always shows how many rules are active.",
    visual: (
      <div className="surface-visual" aria-hidden="true">
        <div className="surface-window"><span /><span /><span /></div>
        <div className="surface-extension"><HeaderKitLogo /><b>6</b></div>
      </div>
    ),
  },
];

export default function Home() {
  const [copied, setCopied] = useState(false);

  const copyCommand = async () => {
    await navigator.clipboard.writeText("npx headerkit --json");
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1500);
  };

  return (
    <main>
      <header className="site-header">
        <a className="brand" href="#top" aria-label="HeaderKit home">
          <HeaderKitLogo />
          <span>HeaderKit</span>
        </a>

        <nav className="nav-links" aria-label="Primary navigation">
          <a href="#features">Features</a>
          <a href="#agent-mode">Agent Mode</a>
          <a href="#privacy">Privacy</a>
          <ExternalLink href={GITHUB_URL}>GitHub</ExternalLink>
        </nav>

        <ExternalLink className="header-cta" href={STORE_URL}>
          Add to Chrome <ArrowIcon />
        </ExternalLink>
      </header>

      <section className="hero" id="top">
        <div className="hero-grid" aria-hidden="true" />
        <div className="hero-glow hero-glow--lavender" aria-hidden="true" />
        <div className="hero-glow hero-glow--lime" aria-hidden="true" />

        <div className="hero-copy">
          <div className="eyebrow">
            <span /> Open-source request control for Chrome &amp; Edge
          </div>
          <h1>
            Control browser requests.
            <em>By hand—or by agent.</em>
          </h1>
          <p className="hero-lede">
            Modify request and response headers, cookies, redirects, and precise
            filters from one lightweight extension. Everything stays local.
          </p>
          <div className="hero-actions">
            <ExternalLink className="button button--primary" href={STORE_URL}>
              Add HeaderKit to Chrome <ArrowIcon />
            </ExternalLink>
            <ExternalLink className="button button--ghost" href={GITHUB_URL}>
              View source on GitHub
            </ExternalLink>
          </div>
          <div className="hero-proof" aria-label="Privacy promises">
            <span><CheckIcon /> No account</span>
            <span><CheckIcon /> No servers</span>
            <span><CheckIcon /> No telemetry</span>
          </div>
        </div>

        <div className="hero-product">
          <div className="product-shot-shell">
            <div className="product-shot-bar">
              <div><i /><i /><i /></div>
              <span>HeaderKit — Open in Tab</span>
              <span className="shot-live"><i /> 1 rule active</span>
            </div>
            <img
              src={asset("headerkit-screenshot.webp")}
              alt="HeaderKit interface showing a request-header rule and the add-card menu"
            />
          </div>
          <div className="floating-proof floating-proof--top">
            <span className="floating-proof__icon">↳</span>
            <span><strong>Redirect</strong><small>Regex groups supported</small></span>
          </div>
          <div className="floating-proof floating-proof--bottom">
            <span className="floating-proof__icon floating-proof__icon--lime">⌘</span>
            <span><strong>Agent Mode</strong><small>Connected locally</small></span>
            <i />
          </div>
        </div>
      </section>

      <section className="signal-strip" aria-label="Product capabilities">
        <span>Request headers</span><i>✦</i>
        <span>Response headers</span><i>✦</i>
        <span>Cookies</span><i>✦</i>
        <span>Redirects</span><i>✦</i>
        <span>Agent control</span>
      </section>

      <section className="section features-section" id="features">
        <div className="section-heading">
          <span className="section-label">01 / FULL TOOLKIT</span>
          <h2>Everything you need to shape a request.</h2>
          <p>
            HeaderKit keeps powerful request manipulation visible and explicit—so
            you always know which rule is active, where it applies, and what it changes.
          </p>
        </div>

        <div className="feature-grid">
          {features.map((feature) => (
            <article className="feature-card" key={feature.index}>
              <div className="feature-card__meta">
                <span>{feature.index}</span><small>{feature.kicker}</small>
              </div>
              <div className="feature-card__visual">{feature.visual}</div>
              <div className="feature-card__copy">
                <h3>{feature.title}</h3>
                <p>{feature.description}</p>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="interface-section">
        <div className="interface-copy">
          <span className="section-label">02 / ONE SHARED UI</span>
          <h2>Complex rules.<br />A remarkably simple surface.</h2>
          <p>
            Add only the cards you need. Configure the profile once, then use the
            same React interface in the compact toolbar popup or a full browser tab.
          </p>
          <div className="interface-points">
            <span><CheckIcon /> Add rules and filters as composable cards</span>
            <span><CheckIcon /> Run multiple profiles at the same time</span>
            <span><CheckIcon /> Import, export, pause, or open in a full tab</span>
          </div>
        </div>
        <div className="interface-shot">
          <img
            src={asset("headerkit-demo.webp")}
            alt="HeaderKit profile editor with the add-card menu open"
          />
        </div>
      </section>

      <section className="agent-section" id="agent-mode">
        <div className="agent-grid" aria-hidden="true" />
        <div className="agent-copy">
          <span className="section-label section-label--light">03 / AGENT MODE</span>
          <h2>Built for humans.<br /><em>Controllable by coding agents.</em></h2>
          <p>
            HeaderKit CLI gives coding agents a machine-readable way to inspect and
            update request headers, response headers, cookies, redirects, and filters
            in your browser—through a local WebSocket connection.
          </p>
          <ExternalLink className="text-link" href={`${GITHUB_URL}/blob/main/cli/README.md`}>
            Explore the CLI protocol <ArrowIcon />
          </ExternalLink>
        </div>

        <div className="agent-product-demo">
          <figure className="agent-shot agent-shot--entry">
            <img
              src={asset("headerkit-cli-entry.webp")}
              alt="HeaderKit profile editor showing the Connect CLI action"
            />
            <figcaption><span>01</span><strong>Connect from HeaderKit</strong></figcaption>
          </figure>
          <figure className="agent-shot agent-shot--pairing">
            <img
              src={asset("headerkit-cli-connect.webp")}
              alt="HeaderKit waiting for a local CLI connection"
            />
            <figcaption><span>02</span><strong>Pair over localhost</strong></figcaption>
          </figure>
          <div className="agent-command-bar">
            <span>$</span><code>npx headerkit --json</code>
            <button onClick={copyCommand} aria-label="Copy HeaderKit CLI command">
              {copied ? "Copied" : "Copy command"}
            </button>
          </div>
        </div>
      </section>

      <section className="privacy-section" id="privacy">
        <div className="privacy-copy">
          <span className="section-label">04 / PRIVACY &amp; TRUST</span>
          <h2>Local by architecture.<br />Open by default.</h2>
          <p>
            HeaderKit runs in your browser. There are no accounts, no remote servers,
            and no telemetry. The full extension and CLI are open source under the MIT license.
          </p>
          <div className="privacy-actions">
            <ExternalLink className="button button--primary" href={GITHUB_URL}>Read the source <ArrowIcon /></ExternalLink>
            <ExternalLink className="button button--ghost" href={`${GITHUB_URL}/blob/main/PRIVACY.md`}>Privacy policy</ExternalLink>
          </div>
        </div>
        <div className="privacy-visual" aria-hidden="true">
          <div className="privacy-logo-ring"><HeaderKitLogo /></div>
          <div className="orbit orbit--one"><span>No servers</span></div>
          <div className="orbit orbit--two"><span>MIT licensed</span></div>
          <div className="orbit orbit--three"><span>No telemetry</span></div>
        </div>
      </section>

      <section className="cta-section">
        <div className="cta-grid" aria-hidden="true" />
        <HeaderKitLogo className="cta-logo" />
        <span className="section-label section-label--light">READY WHEN YOU ARE</span>
        <h2>Make the request layer<br />part of your toolchain.</h2>
        <p>Install HeaderKit, create your first profile, and take back control of the browser.</p>
        <div className="cta-actions">
          <ExternalLink className="button button--white" href={STORE_URL}>Add HeaderKit to Chrome <ArrowIcon /></ExternalLink>
          <ExternalLink className="button button--outline" href={CLI_URL}>View HeaderKit CLI</ExternalLink>
        </div>
        <small>Primary support: Chrome &amp; Edge · Firefox support available with capability differences</small>
      </section>

      <footer>
        <div className="footer-brand">
          <a className="brand" href="#top"><HeaderKitLogo /><span>HeaderKit</span></a>
          <p>Open-source browser request control,<br />for developers and their agents.</p>
        </div>
        <div className="footer-links">
          <div><strong>Product</strong><a href="#features">Features</a><a href="#agent-mode">Agent Mode</a><ExternalLink href={STORE_URL}>Chrome Web Store</ExternalLink></div>
          <div><strong>Resources</strong><ExternalLink href={GITHUB_URL}>GitHub</ExternalLink><ExternalLink href={`${GITHUB_URL}#installation`}>Documentation</ExternalLink><ExternalLink href={CLI_URL}>CLI on npm</ExternalLink></div>
          <div><strong>Project</strong><ExternalLink href={`${GITHUB_URL}/blob/main/PRIVACY.md`}>Privacy</ExternalLink><ExternalLink href={`${GITHUB_URL}/blob/main/LICENSE`}>MIT License</ExternalLink></div>
        </div>
        <div className="footer-bottom"><span>© 2026 HeaderKit</span><span>Version 1.0.1 · Open source</span></div>
      </footer>
    </main>
  );
}
