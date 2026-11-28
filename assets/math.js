// Shared MathJax setup for Engineering Academy lesson pages.
(() => {
  if (window.MathJax) return;

  window.MathJax = {
    tex: {
      inlineMath: [["\\(", "\\)"]],
      displayMath: [["\\[", "\\]"]],
      packages: { "[+]": ["ams"] }
    },
    options: {
      skipHtmlTags: ["script", "noscript", "style", "textarea", "pre", "code"]
    },
    chtml: {
      scale: 1.04,
      matchFontHeight: false
    }
  };

  const script = document.createElement("script");
  script.src = "https://cdn.jsdelivr.net/npm/mathjax@3.2.2/es5/tex-chtml.js";
  script.async = true;
  script.onerror = () => {
    document.documentElement.classList.add("mathjax-unavailable");
    console.warn("MathJax could not be loaded. Check the network connection or CDN availability.");
  };
  document.head.appendChild(script);
})();