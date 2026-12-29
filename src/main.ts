// (first: the modules import each other in circles, and this is where the circle has to start. Started elsewhere, lists are read before they are filled)
import './core/artStyle';
import './render/style';
import {initCloud} from './net/cloud';
import {initMap} from './ui/bigMap';
import './styles/base.css';
import './styles/menus.css';
import './styles/hud.css';
import './styles/settings.css';
import './styles/tree.css';
import './styles/mobile.css';
import './styles/pc.css';
import './styles/lobby.css';
import './styles/garage.css';
import './styles/account.css';
import './styles/war.css';
import './styles/win.css';
import './styles/deeds.css';
import './styles/menu.css';
import './styles/guns.css';
import './styles/board.css';
import './styles/wide.css';
import './styles/panel.css';
import './styles/art.css';
import './styles/clean.css';
import './styles/dash.css';
import './styles/pro.css';
import './styles/modes.css';
import './styles/loading.css';
import './styles/tv.css';
import './styles/sarge.css';
import {initBindings} from './input/bindings';
import {initPause} from './ui/pause';
import {initAim} from './input/aim';
import {initEngine} from './render/engine';
import {initOverlay} from './ui/overlay';
import {initTreeList} from './ui/treeList';
import {initSettingsPanel} from './ui/settingsPanel';
import {initLog} from './dev/log';
import {initPanel} from './dev/panel';
import {initScreen} from './ui/screen';
import {initUpgrades} from './ui/upgrades';
import {initPops} from './ui/pops';
import {initEvolve} from './ui/evolve';
import {initTree} from './ui/tree';
import {initTelemetry} from './dev/telemetry';
import {initMenuSounds} from './audio/menu';
import {initSfx} from './audio/sfx';
import {initLobby} from './ui/lobby';
import {initModes} from './ui/modes';
import {initGarage} from './ui/garage';
import {initTrouble} from './game/trouble';
import {initOnline} from './net/online';
import {initBoot} from './game/boot';
import {initLoading} from './ui/loading';
import {initMusic} from './audio/music';

initTrouble();
initBindings();
initPause();
initAim();
initEngine();
initOverlay();
initTreeList();
initSettingsPanel();
initLog();
initPanel();
initScreen();
initUpgrades();
initPops();
initMap();
initEvolve();
initTree();
initTelemetry();
initSfx();
initMenuSounds();
initLobby();
initModes();
initGarage();
initLoading();
initMusic();
initBoot();
// (the 3D part has painted its textures by now)
initOnline();
initCloud();
// the pictures drawn on canvases use the same typefaces as the page: have them ready before the first one
for (const f of [
  '600 16px "Barlow Condensed"',
  '700 16px "Barlow Condensed"',
  '16px "TN Title"',
  '16px "TN Mark"',
  '700 16px Inter',
  '500 16px Inter',
])
  void document.fonts?.load(f);
