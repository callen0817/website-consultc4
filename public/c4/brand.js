// Reuse the Michroma faces already loaded by C4's application shell.
try {
  if (window.top !== window && window.top.location.origin === location.origin) {
    window.top.document.fonts.forEach(face => {
      if (face.family.toLowerCase().includes("michroma")) document.fonts.add(face);
    });
  }
} catch { /* A downloaded copy uses the system font stack. */ }
