import './commands';

// Ignora exceções não capturadas do React Native Web / React Navigation que não afetam os testes
Cypress.on('uncaught:exception', (err, runnable) => {
  return false;
});

// Polyfills e mocks para ambiente de teste Web / Headless
Cypress.on('window:before:load', (win) => {
  // Polyfills para variáveis globais e componentes JSX bare na build web
  win.feedback = null;
  win.setFeedback = () => {};
  win.FeedbackBanner = function FeedbackBanner() {
    return null;
  };
  win.ConfirmModal = function ConfirmModal() {
    return null;
  };

  // Mock de geolocalização e permissão (evita bloqueio "Permissão de Localização Obrigatória" no Chrome/Electron)
  const mockPosition = () => ({
    coords: {
      latitude: -7.1195,
      longitude: -34.845,
      accuracy: 20,
      altitude: null,
      altitudeAccuracy: null,
      heading: null,
      speed: null,
    },
    timestamp: Date.now(),
  });

  try {
    Object.defineProperty(win.navigator, 'geolocation', {
      value: {
        getCurrentPosition: (success) => {
          if (typeof success === 'function') {
            success(mockPosition());
          }
        },
        watchPosition: (success) => {
          if (typeof success === 'function') {
            success(mockPosition());
          }
          return 1;
        },
        clearWatch: () => {},
      },
      configurable: true,
    });
  } catch (e) {
    // Fallback silencioso
  }

  try {
    if (win.navigator.permissions && win.navigator.permissions.query) {
      const origQuery = win.navigator.permissions.query.bind(win.navigator.permissions);
      win.navigator.permissions.query = (descriptor) => {
        if (descriptor && descriptor.name === 'geolocation') {
          return Promise.resolve({
            state: 'granted',
            onchange: null,
            addEventListener: () => {},
            removeEventListener: () => {},
          });
        }
        return origQuery(descriptor);
      };
    }
  } catch (e) {
    // Fallback silencioso
  }

  // Mock automático para upload de foto de devolução no Expo Web (suporte completo headless)
  const origAppend = win.Node.prototype.appendChild;
  win.Node.prototype.appendChild = function (child) {
    const res = origAppend.call(this, child);
    if (child && child.tagName === 'INPUT' && child.type === 'file') {
      try {
        // Imagem JPEG real de 1x1 pixel válida para o decodificador Image / FileReader
        const base64Data = '/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=';
        const byteCharacters = win.atob(base64Data);
        const byteNumbers = new Array(byteCharacters.length);
        for (let i = 0; i < byteCharacters.length; i++) {
          byteNumbers[i] = byteCharacters.charCodeAt(i);
        }
        const byteArray = new Uint8Array(byteNumbers);
        const blob = new win.Blob([byteArray], { type: 'image/jpeg' });
        const fakeFile = new win.File([blob], 'devolucao-qa.jpg', { type: 'image/jpeg' });

        Object.defineProperty(child, 'files', {
          get: () => [fakeFile],
          configurable: true
        });

        setTimeout(() => {
          child.dispatchEvent(new win.Event('change', { bubbles: true }));
        }, 50);
      } catch (e) {
        // Fallback silencioso
      }
    }
    return res;
  };
});
