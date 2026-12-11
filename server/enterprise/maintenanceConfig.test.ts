import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_MAINTENANCE_MESSAGE,
  DEFAULT_MAINTENANCE_TITLE,
  buildDefaultCommercialConfig,
  sanitizeMaintenanceSettings,
} from './types.ts';

test('default commercial config disables maintenance mode with Thai copy', () => {
  const cfg = buildDefaultCommercialConfig();
  assert.equal(cfg.maintenanceMode, false);
  assert.equal(cfg.maintenanceTitle, DEFAULT_MAINTENANCE_TITLE);
  assert.equal(cfg.maintenanceMessage, DEFAULT_MAINTENANCE_MESSAGE);
  assert.equal(cfg.maintenanceEstimatedReturn, '');
});

test('sanitizeMaintenanceSettings trims, clamps lengths, and rejects non-boolean flags', () => {
  const longTitle = 'A'.repeat(160);
  const longMessage = 'B'.repeat(550);
  const longReturn = 'C'.repeat(140);

  const sanitized = sanitizeMaintenanceSettings(
    {
      maintenanceMode: 'true' as unknown as boolean,
      maintenanceTitle: `  ${longTitle}  `,
      maintenanceMessage: `  ${longMessage}  `,
      maintenanceEstimatedReturn: `  ${longReturn}  `,
    },
    { maintenanceMode: false }
  );

  assert.equal(sanitized.maintenanceMode, false);
  assert.equal(sanitized.maintenanceTitle.length, 100);
  assert.equal(sanitized.maintenanceMessage.length, 400);
  assert.equal(sanitized.maintenanceEstimatedReturn.length, 80);
});

test('sanitizeMaintenanceSettings falls back to defaults on blank strings and preserves boolean toggle', () => {
  const sanitized = sanitizeMaintenanceSettings({
    maintenanceMode: true,
    maintenanceTitle: '   ',
    maintenanceMessage: '',
    maintenanceEstimatedReturn: 'ประมาณ 22:30 น.',
  });

  assert.equal(sanitized.maintenanceMode, true);
  assert.equal(sanitized.maintenanceTitle, DEFAULT_MAINTENANCE_TITLE);
  assert.equal(sanitized.maintenanceMessage, DEFAULT_MAINTENANCE_MESSAGE);
  assert.equal(sanitized.maintenanceEstimatedReturn, 'ประมาณ 22:30 น.');
});
