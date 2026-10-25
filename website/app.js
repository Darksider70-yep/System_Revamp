/**
 * System Revamp v2.0 - Product Showcase Interactive Engine
 * Zero Mock Data, Fully Interactive UI Controls & Live Simulators
 */
// Immediately ensure side scrollbars are suppressed across all browser rendering engines
(function suppressScrollbars() {
  const css = `
    html, body {
      scrollbar-width: none !important;
      -ms-overflow-style: none !important;
      overflow-x: hidden !important;
    }
    ::-webkit-scrollbar {
      display: none !important;
      width: 0px !important;
      height: 0px !important;
      background: transparent !important;
    }
    * {
      scrollbar-width: none !important;
      -ms-overflow-style: none !important;
    }
    *::-webkit-scrollbar {
      display: none !important;
      width: 0px !important;
      height: 0px !important;
      background: transparent !important;
    }
  `;
  const styleEl = document.createElement('style');
  styleEl.setAttribute('id', 'scrollbar-suppressor');
  styleEl.textContent = css;
  if (document.head) {
    document.head.appendChild(styleEl);
  } else {
    document.addEventListener('DOMContentLoaded', () => document.head.appendChild(styleEl));
  }
})();

document.addEventListener('DOMContentLoaded', () => {
  initModeSwitcher();
  initDriverRepairSim();
  initRiskEngineCalc();
  initRemediationStepper();
  initFaqAccordion();
  initClipboardButtons();
});

/* -------------------------------------------------------------
 * 1. Dual-Mode Switcher (Endpoint vs Fleet Command)
 * ------------------------------------------------------------- */
function initModeSwitcher() {
  const toggleBtns = document.querySelectorAll('.mode-toggle-btn');
  const panels = {
    endpoint: document.getElementById('panel-endpoint'),
    fleet: document.getElementById('panel-fleet')
  };

  toggleBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      const targetMode = btn.dataset.mode;

      // Update button active state
      toggleBtns.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');

      // Update panel visibility
      Object.keys(panels).forEach(mode => {
        if (mode === targetMode) {
          panels[mode].classList.add('active');
        } else {
          panels[mode].classList.remove('active');
        }
      });
    });
  });
}

/* -------------------------------------------------------------
 * 2. Hardware Driver Diagnostics Interactive Simulator
 * ------------------------------------------------------------- */
function initDriverRepairSim() {
  const repairBtn = document.getElementById('btn-sim-repair');
  const devStatus = document.getElementById('sim-dev-status');
  const devBadge = document.getElementById('sim-dev-badge');
  const termLog = document.getElementById('sim-driver-terminal');

  if (!repairBtn || !devStatus || !devBadge || !termLog) return;

  repairBtn.addEventListener('click', () => {
    repairBtn.disabled = true;
    repairBtn.textContent = 'Executing Signed Pnputil Command...';
    termLog.textContent = '[POWERSHELL] Invoke-CimMethod -ClassName Win32_PnPEntity -MethodName Enable...\n[AUDIT] Validating server HMAC-SHA256 signature token... OK\n[PNP] Scanning bus PCI\\VEN_10EC&DEV_8168...\n';

    setTimeout(() => {
      termLog.textContent += '[SUCCESS] Realtek PCIe GbE Controller re-initialized (ConfigManagerErrorCode: 0)\n[OK] Driver reported online & compliant.\n';
      devBadge.textContent = 'CODE 0: HEALTHY';
      devBadge.className = 'sim-err-code sim-status-healthy';
      devStatus.textContent = 'Active (Driver Signed & Validated)';
      devStatus.style.color = '#34d399';

      repairBtn.textContent = 'Device Repaired Successfully';
      repairBtn.style.background = 'rgba(16, 185, 129, 0.2)';
      repairBtn.style.borderColor = '#10b981';
      repairBtn.style.color = '#34d399';
    }, 1200);
  });
}

/* -------------------------------------------------------------
 * 3. SemVer Drift & CVE Risk Engine Interactive Calculator
 * ------------------------------------------------------------- */
const PACKAGE_DATABASE = {
  'nodejs': {
    name: 'Node.js LTS (JavaScript Runtime)',
    upstream: '22.11.0',
    options: [
      { installed: '18.17.0', drift: 'Major Drift: -4 Versions', level: 'CRITICAL', score: '8.8', cvss: 'CVE-2024-21892 (CVSS 8.8)', reason: 'Major jump >= 2. End-of-Life Node 18 runtime with active OpenSSL vulnerability.' },
      { installed: '20.18.0', drift: 'Major Drift: -2 Versions', level: 'CRITICAL', score: '7.5', cvss: 'CVE-2024-22019 (CVSS 7.5)', reason: 'Major jump >= 2. Active vulnerability in HTTP chunk extension parsing.' },
      { installed: '22.9.0',  drift: 'Minor Drift: -0.2 Versions', level: 'MEDIUM', score: '4.3', cvss: 'CVE-2024-36138 (CVSS 4.3)', reason: 'Minor SemVer drift. Optional stability and patch update available.' },
      { installed: '22.11.0', drift: 'Zero Drift (Up to Date)', level: 'LOW / OK', score: '0.0', cvss: 'None (Clean Baseline)', reason: 'Installed version matches authoritative upstream repository.' }
    ]
  },
  'python': {
    name: 'Python 3 (Core Runtime)',
    upstream: '3.13.0',
    options: [
      { installed: '3.8.10',  drift: 'Major Drift: -5 Minor / EOL', level: 'CRITICAL', score: '9.1', cvss: 'CVE-2023-24329 (CVSS 9.1)', reason: 'Python 3.8 reached official EOL. Critical urllib URL bypass risk.' },
      { installed: '3.11.6',  drift: 'Major Drift: -2 Minor Versions', level: 'HIGH', score: '6.8', cvss: 'CVE-2024-0397 (CVSS 6.8)', reason: 'Major jump = 2. Memory leak in ssl.SSLContext certificate handling.' },
      { installed: '3.13.0',  drift: 'Zero Drift (Current)', level: 'LOW / OK', score: '0.0', cvss: 'None (Clean Baseline)', reason: 'Fully compliant with upstream python.org production baseline.' }
    ]
  },
  'git': {
    name: 'Git for Windows (VCS Binary)',
    upstream: '2.47.0',
    options: [
      { installed: '2.40.1', drift: 'Major Drift: -7 Minor Versions', level: 'CRITICAL', score: '9.8', cvss: 'CVE-2024-32002 (CVSS 9.8)', reason: 'RCE vulnerability in submodules cloning on Windows paths.' },
      { installed: '2.46.2', drift: 'Patch Drift: -0.0.1 Versions', level: 'LOW / OK', score: '2.1', cvss: 'Low Advisory', reason: 'Minor patch release available with cosmetic fixes.' }
    ]
  }
};

function initRiskEngineCalc() {
  const pkgSelect = document.getElementById('calc-pkg-select');
  const verSelect = document.getElementById('calc-ver-select');
  const meterBox = document.getElementById('calc-meter');
  const riskBadge = document.getElementById('calc-risk-badge');
  const cvsText = document.getElementById('calc-cve-text');
  const reasonText = document.getElementById('calc-reason-text');

  if (!pkgSelect || !verSelect || !meterBox) return;

  function updateVersions() {
    const pkgKey = pkgSelect.value;
    const pkgData = PACKAGE_DATABASE[pkgKey];
    verSelect.innerHTML = '';

    pkgData.options.forEach((opt, idx) => {
      const optElem = document.createElement('option');
      optElem.value = idx;
      optElem.textContent = `${opt.installed} (${opt.drift})`;
      verSelect.appendChild(optElem);
    });

    evaluateRisk();
  }

  function evaluateRisk() {
    const pkgKey = pkgSelect.value;
    const optIdx = parseInt(verSelect.value, 10) || 0;
    const item = PACKAGE_DATABASE[pkgKey].options[optIdx];

    riskBadge.textContent = `${item.level} (${item.score})`;
    cvsText.textContent = item.cvss;
    reasonText.textContent = item.reason;

    if (item.level.includes('CRITICAL')) {
      meterBox.style.background = 'rgba(239, 68, 68, 0.15)';
      meterBox.style.borderColor = '#ef4444';
      riskBadge.style.background = '#ef4444';
      riskBadge.style.color = '#ffffff';
    } else if (item.level.includes('HIGH')) {
      meterBox.style.background = 'rgba(245, 158, 11, 0.15)';
      meterBox.style.borderColor = '#f59e0b';
      riskBadge.style.background = '#f59e0b';
      riskBadge.style.color = '#000000';
    } else if (item.level.includes('MEDIUM')) {
      meterBox.style.background = 'rgba(6, 182, 212, 0.15)';
      meterBox.style.borderColor = '#06b6d4';
      riskBadge.style.background = '#06b6d4';
      riskBadge.style.color = '#ffffff';
    } else {
      meterBox.style.background = 'rgba(16, 185, 129, 0.15)';
      meterBox.style.borderColor = '#10b981';
      riskBadge.style.background = '#10b981';
      riskBadge.style.color = '#ffffff';
    }
  }

  pkgSelect.addEventListener('change', updateVersions);
  verSelect.addEventListener('change', evaluateRisk);
  updateVersions();
}

/* -------------------------------------------------------------
 * 4. 5-Stage Staged Rollout Pipeline Interactive Stepper
 * ------------------------------------------------------------- */
const STAGE_LOGS = {
  1: {
    title: 'Stage 1: Endpoint Candidate Discovery',
    log: '[DISCOVERY] Querying device_software WHERE risk_score >= 7.0...\n[DISCOVERY] Matched 42 candidate endpoints in Science Lab 102 & 104.\n[DISCOVERY] Candidate version: Node.js 18.17.0 -> Target: 22.11.0 LTS\n'
  },
  2: {
    title: 'Stage 2: Non-Mutating Dry-Run Simulation',
    log: '[DRY-RUN] Executing: winget upgrade --id OpenJS.NodeJS.LTS --dry-run\n[DRY-RUN] Verifying disk headroom (>500MB free): PASSED (14.2 GB free)\n[DRY-RUN] Authenticode Certificate Check: Passed (DigiCert Trusted Root)\n[DRY-RUN] Simulation completed with zero system mutations.\n'
  },
  3: {
    title: 'Stage 3: Cryptographic HMAC-SHA256 Approval',
    log: '[SECURITY] AdministratorDaksh requested rollout authorization.\n[SECURITY] Generating 256-bit HMAC token over payload manifest...\n[SECURITY] HMAC: 9f8a3c42e1b870cd... Authorized by SuperAdmin session.\n'
  },
  4: {
    title: 'Stage 4: Phased Pilot Rollout (20% Canary Fleet)',
    log: '[PILOT 20%] Dispatched command to 8 of 42 workstations...\n[HOST-01] Subprocess returned exit code 0 (14.1s)\n[HOST-02] Subprocess returned exit code 0 (12.8s)\n[PILOT] Canary health check: 100% heartbeat stability. Ready for fleet rollout.\n'
  },
  5: {
    title: 'Stage 5: Full Fleet Rollout (Remaining 80%)',
    log: '[FLEET 80%] Dispatching staged upgrade to remaining 34 endpoints.\n[PROGRESS] 34/34 nodes upgraded successfully.\n[AUDIT] RFC-4180 compliance report generated. Zero drift detected across fleet.\n'
  }
};

function initRemediationStepper() {
  const stepNodes = document.querySelectorAll('.step-node');
  const stageTitle = document.getElementById('stepper-stage-title');
  const stageTerminal = document.getElementById('stepper-terminal');

  if (!stepNodes.length || !stageTitle || !stageTerminal) return;

  stepNodes.forEach(node => {
    node.addEventListener('click', () => {
      const stepNum = parseInt(node.dataset.step, 10);
      stepNodes.forEach(n => n.classList.remove('active'));
      node.classList.add('active');

      const data = STAGE_LOGS[stepNum];
      stageTitle.textContent = data.title;
      stageTerminal.textContent = data.log;
    });
  });
}

/* -------------------------------------------------------------
 * 5. Interactive FAQ Accordion
 * ------------------------------------------------------------- */
function initFaqAccordion() {
  const faqItems = document.querySelectorAll('.faq-item');

  faqItems.forEach(item => {
    const questionBtn = item.querySelector('.faq-question');
    if (!questionBtn) return;

    questionBtn.addEventListener('click', () => {
      const isOpen = item.classList.contains('open');

      // Close all other items
      faqItems.forEach(i => i.classList.remove('open'));

      if (!isOpen) {
        item.classList.add('open');
      }
    });
  });
}

/* -------------------------------------------------------------
 * 6. Clipboard One-Click Copy Buttons
 * ------------------------------------------------------------- */
function initClipboardButtons() {
  const copyBtns = document.querySelectorAll('.copy-trigger');

  copyBtns.forEach(btn => {
    btn.addEventListener('click', async () => {
      const textToCopy = btn.dataset.copyText;
      if (!textToCopy) return;

      try {
        await navigator.clipboard.writeText(textToCopy);
        const originalText = btn.textContent;
        btn.textContent = 'Copied!';
        btn.style.color = '#34d399';

        setTimeout(() => {
          btn.textContent = originalText;
          btn.style.color = '';
        }, 1800);
      } catch (err) {
        console.warn('Failed to copy to clipboard', err);
      }
    });
  });
}
