// Popup UI controller

document.addEventListener("DOMContentLoaded", async () => {
  // Load current configuration
  const response = await chrome.runtime.sendMessage({ action: "getConfig" });
  const { proxyConfig, whitelist, vpnDetected, autoAddMode } = response;

  // Update UI
  document.getElementById("proxyToggle").checked = proxyConfig.enabled;
  document.getElementById("autoAddToggle").checked = autoAddMode;
  document.getElementById("proxyType").value = proxyConfig.type;
  document.getElementById("proxyHost").value = proxyConfig.host;
  document.getElementById("proxyPort").value = proxyConfig.port;

  // Update VPN status
  updateVpnStatus(vpnDetected);

  // Render whitelist
  renderWhitelist(whitelist);

  // Show detected domains for current tab
  chrome.tabs.query({ active: true, currentWindow: true }, async (tabs) => {
    if (tabs[0] && tabs[0].id) {
      const domainsResponse = await chrome.runtime.sendMessage({
        action: "getTabDomains",
        tabId: tabs[0].id,
      });

      if (domainsResponse.domains && domainsResponse.domains.length > 0) {
        showDetectedDomains(domainsResponse.domains);
      }
    }
  });

  // Event listeners
  document
    .getElementById("proxyToggle")
    .addEventListener("change", async (e) => {
      await chrome.runtime.sendMessage({
        action: "toggleProxy",
        enabled: e.target.checked,
      });
    });

  document
    .getElementById("autoAddToggle")
    .addEventListener("change", async (e) => {
      await chrome.runtime.sendMessage({
        action: "toggleAutoAdd",
        enabled: e.target.checked,
      });

      // Show feedback
      const label = e.target.parentElement.nextElementSibling;
      const originalText = label.textContent;
      if (e.target.checked) {
        label.textContent = "🤖 Auto-Add Related: ON ✓";
        label.style.color = "#10b981";
      } else {
        label.textContent = "🤖 Auto-Add Related: OFF";
        label.style.color = "#ef4444";
      }
      setTimeout(() => {
        label.textContent = originalText;
        label.style.color = "";
      }, 2000);
    });

  document.getElementById("saveConfig").addEventListener("click", async () => {
    const newConfig = {
      enabled: document.getElementById("proxyToggle").checked,
      type: document.getElementById("proxyType").value,
      host: document.getElementById("proxyHost").value,
      port: document.getElementById("proxyPort").value,
    };

    await chrome.runtime.sendMessage({
      action: "updateConfig",
      proxyConfig: newConfig,
    });

    // Show feedback
    const btn = document.getElementById("saveConfig");
    const originalText = btn.textContent;
    btn.textContent = "✓ Saved!";
    btn.style.background = "#10b981";
    setTimeout(() => {
      btn.textContent = originalText;
      btn.style.background = "";
    }, 1500);
  });

  document
    .getElementById("addCurrentSite")
    .addEventListener("click", async () => {
      const btn = document.getElementById("addCurrentSite");
      const originalText = btn.textContent;

      const [tab] = await chrome.tabs.query({
        active: true,
        currentWindow: true,
      });

      // Check if it's a valid URL
      if (
        !tab.url ||
        tab.url.startsWith("chrome://") ||
        tab.url.startsWith("edge://")
      ) {
        btn.textContent = "❌ Cannot add this page";
        btn.style.background = "#ef4444";
        setTimeout(() => {
          btn.textContent = originalText;
          btn.style.background = "";
        }, 2000);
        return;
      }

      const url = new URL(tab.url);
      const mainDomain = url.hostname;

      // Show loading state
      btn.textContent = "🔍 Detecting domains...";
      btn.disabled = true;

      // Wait a bit to ensure all requests are captured
      await new Promise((resolve) => setTimeout(resolve, 500));

      // Get all domains used by this tab
      const domainsResponse = await chrome.runtime.sendMessage({
        action: "getTabDomains",
        tabId: tab.id,
      });

      let allDomains =
        domainsResponse.domains && domainsResponse.domains.length > 0
          ? domainsResponse.domains
          : [mainDomain];

      // Also add the main domain if not present
      if (!allDomains.includes(mainDomain)) {
        allDomains.unshift(mainDomain);
      }

      // Remove www prefix version and non-www version should both be included
      const domainsToAdd = new Set(allDomains);
      allDomains.forEach((domain) => {
        if (domain.startsWith("www.")) {
          domainsToAdd.add(domain.substring(4));
        } else {
          domainsToAdd.add("www." + domain);
        }
      });

      // Add all domains to whitelist
      const response = await chrome.runtime.sendMessage({
        action: "addToWhitelist",
        domains: Array.from(domainsToAdd),
      });

      // Show success feedback
      const addedCount = response.added ? response.added.length : 0;

      if (addedCount > 0) {
        btn.textContent = `✓ Added ${addedCount} domain${
          addedCount > 1 ? "s" : ""
        }`;
        btn.style.background = "#10b981";
      } else {
        btn.textContent = "✓ Already in whitelist";
        btn.style.background = "#64748b";
      }

      btn.disabled = false;

      setTimeout(() => {
        btn.textContent = originalText;
        btn.style.background = "";
      }, 3000);

      renderWhitelist(response.whitelist);

      // Refresh the detected domains display
      showDetectedDomains(Array.from(domainsToAdd));
    });
});

function renderWhitelist(whitelist) {
  const container = document.getElementById("whitelistContainer");
  container.innerHTML = "";

  if (whitelist.length === 0) {
    container.innerHTML =
      '<p style="color: #94a3b8; font-size: 13px;">No domains in whitelist</p>';
    return;
  }

  whitelist.forEach((domain) => {
    const item = document.createElement("div");
    item.className = "whitelist-item";
    item.innerHTML = `
      <span>${domain}</span>
      <button class="btn btn-danger" data-domain="${domain}">Remove</button>
    `;
    container.appendChild(item);
  });

  // Add remove listeners
  container.querySelectorAll(".btn-danger").forEach((btn) => {
    btn.addEventListener("click", async (e) => {
      const domain = e.target.getAttribute("data-domain");
      const response = await chrome.runtime.sendMessage({
        action: "removeFromWhitelist",
        domain: domain,
      });
      renderWhitelist(response.whitelist);
    });
  });
}

function updateVpnStatus(vpnDetected) {
  const indicator = document.getElementById("vpnStatus");
  if (vpnDetected) {
    indicator.classList.add("vpn-active");
    indicator.title = "VPN Detected - Proxy Disabled";
  } else {
    indicator.classList.remove("vpn-active");
    indicator.title = "Normal Mode";
  }
}

function showDetectedDomains(domains) {
  const container = document.getElementById("detectedDomains");
  const list = document.getElementById("detectedList");

  if (domains.length === 0) {
    container.style.display = "none";
    return;
  }

  container.style.display = "block";
  list.innerHTML = "";

  // Get current whitelist from the already loaded data
  chrome.runtime.sendMessage({ action: "getConfig" }, (response) => {
    const whitelist = response.whitelist || [];

    // Show up to 30 domains
    domains.slice(0, 30).forEach((domain) => {
      const tag = document.createElement("span");
      tag.className = "detected-domain-tag";

      // Check if already in whitelist
      const inWhitelist = whitelist.some(
        (w) => domain === w || domain.endsWith("." + w)
      );

      if (inWhitelist) {
        tag.style.background = "#10b981"; // Green for already added
        tag.textContent = "✓ " + domain;
      } else {
        tag.style.background = "#667eea"; // Purple for not added
        tag.textContent = domain;
      }

      tag.title =
        domain + (inWhitelist ? " (in whitelist)" : " (not in whitelist)");
      list.appendChild(tag);
    });

    if (domains.length > 30) {
      const more = document.createElement("span");
      more.className = "detected-domain-tag";
      more.textContent = `+${domains.length - 30} more`;
      more.style.background = "#94a3b8";
      list.appendChild(more);
    }
  });
}
