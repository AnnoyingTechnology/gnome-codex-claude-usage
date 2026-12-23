import Gio from 'gi://Gio';
import GLib from 'gi://GLib';

import {STATE_OK, STATE_ERROR, errorUsage, makeWindow} from '../usage.js';

export const ID = 'agy';
export const NAME = 'Antigravity CLI';
export const ICON = 'agy-symbolic.svg';

// The CLI owns authentication and token refresh.
export function credentialPaths() {
    return [];
}

export function parseUsage(data) {
    const groups = data?.command?.data?.groups;
    if (data?.status !== 'SUCCESS' || !Array.isArray(groups))
        return errorUsage(STATE_ERROR, 'Check “agy usage” and run “agy login” if needed.');

    const quotas = [];
    for (const group of groups) {
        if (!Array.isArray(group?.buckets) || typeof group.name !== 'string')
            continue;
        const buckets = group.buckets.filter(b => b && !b.disabled && ['5h', 'weekly'].includes(b.window) &&
            Number.isFinite(b.remaining_fraction) && b.remaining_fraction >= 0 &&
            b.remaining_fraction <= 1);
        if (buckets.length)
            quotas.push({name: group.name.replace(/ models$/i, ''), buckets});
    }

    // Keep the panel on Gemini even if the CLI reorders its groups.
    const main = quotas.find(q => /^gemini\b/i.test(q.name)) ?? quotas[0];
    const windows = [];
    for (const group of quotas) {
        for (const b of group.buckets) {
            const period = b.window === '5h' ? 'primary' : 'secondary';
            const label = b.window === '5h' ? '5-hour' : 'Weekly';
            const id = group === main ? period : `agy-${group.name}-${period}`;
            windows.push(makeWindow(id, (1 - b.remaining_fraction) * 100,
                Date.parse(b.reset_time) / 1000, `${group.name} · ${label}`));
        }
    }
    if (!windows.length)
        return errorUsage(STATE_ERROR, 'No active quotas reported by agy.');
    const order = w => w.id === 'primary' ? 0 : w.id === 'secondary' ? 1 : 2;
    windows.sort((a, b) => order(a) - order(b));
    return {state: STATE_OK, windows, limitReached: windows.some(w => w.standard && w.usedPercent === 100)};
}

export async function fetchUsage(cancellable) {
    const local = GLib.build_filenamev([GLib.get_home_dir(), '.local', 'bin', 'agy']);
    const executable = GLib.find_program_in_path('agy') ??
        (GLib.file_test(local, GLib.FileTest.IS_EXECUTABLE) ? local : null);
    if (!executable)
        return errorUsage(STATE_ERROR, 'Install agy in PATH or ~/.local/bin.');

    const launcher = new Gio.SubprocessLauncher({
        flags: Gio.SubprocessFlags.STDOUT_PIPE | Gio.SubprocessFlags.STDERR_SILENCE,
    });
    launcher.set_cwd(GLib.get_home_dir());
    const child = launcher.spawnv([executable, 'usage', '--json']);
    const cancelId = cancellable.connect(() => child.force_exit());
    let timeout = GLib.timeout_add_seconds(GLib.PRIORITY_DEFAULT, 20, () => {
        timeout = 0;
        child.force_exit();
        return GLib.SOURCE_REMOVE;
    });
    try {
        const stdout = await new Promise((resolve, reject) => {
            child.communicate_utf8_async(null, cancellable, (proc, result) => {
                try {
                    resolve(proc.communicate_utf8_finish(result)[1]);
                } catch (e) {
                    reject(e);
                }
            });
        });
        if (!timeout)
            return errorUsage(STATE_ERROR, 'agy usage timed out.');
        return parseUsage(child.get_successful() ? JSON.parse(stdout) : null);
    } catch {
        return errorUsage(STATE_ERROR, 'Could not read quota data from “agy usage --json”.');
    } finally {
        if (timeout)
            GLib.source_remove(timeout);
        cancellable.disconnect(cancelId);
    }
}
