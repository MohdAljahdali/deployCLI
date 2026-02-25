import {
  createPrompt,
  useState,
  useKeypress,
  isUpKey,
  isDownKey,
  isEnterKey,
  isSpaceKey,
} from '@inquirer/core';
import { input, select } from '@inquirer/prompts';
import type { ProjectConfig } from '../types/config.js';
import type { ScreenConfig } from '../types/config.js';
import { getL } from '../i18n/loader.js';
import { theme } from './theme.js';
import { saveProjectConfig } from '../utils/config.js';
import { migrateScreenshotScreens } from '../utils/screenshot-config.js';

export const reorderScreensPrompt = createPrompt<ScreenConfig[], {
  message: string;
  items: ScreenConfig[];
}>((config, done) => {
  const [items, setItems] = useState<ScreenConfig[]>([...config.items]);
  const [cursor, setCursor] = useState(0);
  const [dragging, setDragging] = useState(false);

  useKeypress((key) => {
    if (isUpKey(key)) {
      const next = Math.max(0, cursor - 1);
      if (dragging) {
        const arr = [...items];
        const a = arr[cursor];
        const b = arr[next];
        if (a !== undefined && b !== undefined) {
          arr[cursor] = b;
          arr[next] = a;
          setItems(arr);
        }
      }
      setCursor(next);
    } else if (isDownKey(key)) {
      const next = Math.min(items.length - 1, cursor + 1);
      if (dragging) {
        const arr = [...items];
        const a = arr[cursor];
        const b = arr[next];
        if (a !== undefined && b !== undefined) {
          arr[cursor] = b;
          arr[next] = a;
          setItems(arr);
        }
      }
      setCursor(next);
    } else if (isSpaceKey(key)) {
      setDragging(!dragging);
    } else if (isEnterKey(key)) {
      done(items);
    }
  });

  const L = getL();
  const lines = items.map((item, i) => {
    const isCursor = i === cursor;
    const prefix = dragging && isCursor ? '✥' : isCursor ? '›' : ' ';
    const enabledMark = item.enabled === false ? theme.dim('[disabled]') : '';
    return `  ${prefix} ${item.name} ${enabledMark}`;
  });

  const hint = theme.dim(String(L.screenshot.reorderHint()));
  return `${config.message}\n${lines.join('\n')}\n${hint}`;
});

export function renderSessionHeader(
  index: number,
  total: number,
  screenName: string,
  description?: string
): void {
  const L = getL();
  console.log('');
  console.log(theme.value(String(L.screenshot.capturingScreen({ index, total, name: screenName }))));
  if (description) {
    console.log(theme.dim(String(L.screenshot.screenDescription({ description }))));
  }
}

export async function runManageScreensTui(projectConfig: ProjectConfig): Promise<ProjectConfig> {
  let config = { ...projectConfig };
  const L = getL();

  while (true) {
    // Always show current screen count
    const screens = migrateScreenshotScreens(config.screenshotScreens);
    console.log('');
    console.log(theme.value(String(L.screenshot.manageScreens())));
    if (screens.length === 0) {
      console.log(theme.warning('No screens configured yet.'));
    } else {
      screens.forEach((s, i) => {
        const enabledMark = s.enabled === false ? theme.dim(' [disabled]') : '';
        console.log(`  ${i + 1}. ${s.name}${enabledMark}`);
      });
    }

    type ManageChoice = 'add' | 'reorder' | 'toggle' | 'delete' | 'back';
    const action = await select<ManageChoice>({
      message: String(L.screenshot.manageScreens()),
      choices: [
        { name: String(L.screenshot.addScreen()), value: 'add' as const },
        ...(screens.length > 1 ? [{ name: String(L.screenshot.reorderScreens()), value: 'reorder' as const }] : []),
        ...(screens.length > 0 ? [
          { name: String(L.screenshot.toggleScreen()), value: 'toggle' as const },
          { name: String(L.screenshot.deleteScreen()), value: 'delete' as const },
        ] : []),
        { name: String(L.screenshot.backToMenu()), value: 'back' as const },
      ],
    });

    if (action === 'back') break;

    if (action === 'add') {
      const name = await input({ message: String(L.screenshot.enterScreenName()) });
      if (name.trim()) {
        const newScreen: ScreenConfig = { name: name.trim(), enabled: true, platform: ['ios', 'android'] };
        screens.push(newScreen);
        config = { ...config, screenshotScreens: screens };
        await saveProjectConfig(config);
        console.log(theme.success(String(L.screenshot.screenAdded({ name: name.trim() }))));
      }
    }

    if (action === 'reorder' && screens.length > 1) {
      const reordered = await reorderScreensPrompt({
        message: String(L.screenshot.reorderScreens()),
        items: screens,
      });
      config = { ...config, screenshotScreens: reordered };
      await saveProjectConfig(config);
    }

    if (action === 'toggle' && screens.length > 0) {
      const choices = screens.map((s, i) => ({
        name: `${s.name}${s.enabled === false ? ' [disabled]' : ''}`,
        value: i,
      }));
      const idx = await select<number>({ message: String(L.screenshot.toggleScreen()), choices });
      const target = screens[idx];
      if (target !== undefined) {
        target.enabled = target.enabled !== false ? false : true;
        const state = target.enabled
          ? String(L.screenshot.screenEnabled())
          : String(L.screenshot.screenDisabled());
        config = { ...config, screenshotScreens: screens };
        await saveProjectConfig(config);
        console.log(theme.success(String(L.screenshot.screenToggled({ name: target.name, state }))));
      }
    }

    if (action === 'delete' && screens.length > 0) {
      const choices = screens.map((s, i) => ({ name: s.name, value: i }));
      const idx = await select<number>({ message: String(L.screenshot.deleteScreen()), choices });
      const deleted = screens.splice(idx, 1)[0];
      if (deleted !== undefined) {
        config = { ...config, screenshotScreens: screens };
        await saveProjectConfig(config);
        console.log(theme.success(String(L.screenshot.screenDeleted({ name: deleted.name }))));
      }
    }
  }

  return config;
}
