import { applySettingsToDOM, initCursorTrail, setCurrentUser } from './store.js';
import { fetchCurrentAccount } from './api.js';
import { registerRoute, startRouter, navigate } from './router.js';
import { mountTopbar, updateTopbarActive } from './ui/topbar.js';
import { renderNavView } from './views/nav.js';
import { renderHomeView } from './views/home.js';
import { renderEntryView } from './views/entry.js';
import { renderRouteView } from './views/route.js';
import { renderSectionView } from './views/section.js';
import { renderArchiveView } from './views/archive.js';
import { renderNotesView } from './views/notes.js';
import { renderProfileView } from './views/profile.js';
import { renderGalleryView } from './views/gallery.js';
import { renderSphereView } from './views/sphere.js';
import { renderTerminalView } from './views/terminal.js';
import { renderAdminView } from './views/admin.js';
import { createModuleStubView } from './views/module-stub.js';

applySettingsToDOM();
initCursorTrail();
mountTopbar(navigate);

registerRoute('/nav', renderNavView);
registerRoute('/home', renderHomeView);
registerRoute('/entry', renderEntryView);
registerRoute('/community', createModuleStubView('community'));
registerRoute('/bulletin', createModuleStubView('bulletin'));
registerRoute('/games', createModuleStubView('games'));
registerRoute('/admin', renderAdminView);
registerRoute('/route', renderRouteView);
registerRoute('/section', renderSectionView);
registerRoute('/archive', renderArchiveView);
registerRoute('/notes', renderNotesView);
registerRoute('/profile', renderProfileView);
registerRoute('/gallery', renderGalleryView);
registerRoute('/sphere', renderSphereView);
registerRoute('/terminal', renderTerminalView);

// Silent session check against /api/auth/me (HttpOnly cookie)
fetchCurrentAccount()
  .then(res => { if (res?.user) setCurrentUser(res.user); })
  .catch(() => {});

startRouter(parsed => updateTopbarActive(parsed.path));
