/**
 * Agendador confiável de lembretes do Lembretes Rápidos.
 * - Executa no processo principal Electron (funciona mesmo com a janela fechada).
 * - Proteção contra alertas duplicados por chave determinística (id + timestamp).
 * - Recuperação de lembretes pendentes/atrasados após reinicialização ou suspensão do Windows.
 */
function buildTriggerKey(reminder) {
  const ts = new Date(reminder.scheduledAt).getTime();
  return `${reminder.id}::${ts}`;
}

function getNextOccurrenceIso(isoDate, repeat) {
  if (!repeat || repeat === 'none') return null;
  const base = new Date(isoDate);
  const now = new Date();
  const next = new Date(base.getTime());

  // Garante que a próxima ocorrência esteja sempre no futuro
  while (next.getTime() <= now.getTime()) {
    if (repeat === 'daily') {
      next.setDate(next.getDate() + 1);
    } else if (repeat === 'weekly') {
      next.setDate(next.getDate() + 7);
    } else if (repeat === 'weekdays') {
      next.setDate(next.getDate() + 1);
      while (next.getDay() === 0 || next.getDay() === 6) {
        next.setDate(next.getDate() + 1);
      }
    } else {
      return null;
    }
  }
  return next.toISOString();
}

class ReminderScheduler {
  constructor(store, onDueReminder, onStateChanged) {
    this.store = store;
    this.onDueReminder = onDueReminder;
    this.onStateChanged = onStateChanged;
    this.firedKeys = new Set();
    this.timer = null;

    // Reidrata chaves já disparadas do histórico persistido para evitar duplicatas após reinício
    for (const item of this.store.data.alertHistory) {
      if (item && item.triggerKey) {
        this.firedKeys.add(item.triggerKey);
      }
    }
  }

  start() {
    if (this.timer) return;
    // Verifica imediatamente na inicialização (recuperação pós-reinicialização)
    this.checkDue(true);
    this.timer = setInterval(() => this.checkDue(false), 1000);
  }

  stop() {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  checkDue(isStartupRecovery = false) {
    const now = Date.now();
    const { reminders, settings } = this.store.data;
    let changed = false;

    for (const reminder of reminders) {
      if (reminder.status !== 'pending' && reminder.status !== 'snoozed') {
        continue;
      }

      const scheduledMs = new Date(reminder.scheduledAt).getTime();
      if (!Number.isFinite(scheduledMs) || scheduledMs > now) {
        continue;
      }

      const triggerKey = buildTriggerKey(reminder);
      if (
        this.firedKeys.has(triggerKey) ||
        reminder.triggeredKey === triggerKey ||
        this.store.hasTriggeredKey(triggerKey)
      ) {
        continue;
      }

      const delayMs = now - scheduledMs;
      const isMissedOnStartup = isStartupRecovery && delayMs > 60 * 1000;

      // Se a opção de recuperar atrasados estiver desativada e passou mais de 2 min após reboot
      if (isMissedOnStartup && !settings.recoverMissedOnStartup) {
        continue;
      }

      // Marca imediatamente em memória e disco ANTES de abrir a janela (proteção contra duplicidade)
      this.firedKeys.add(triggerKey);
      const updated = this.store.updateReminder(reminder.id, {
        status: 'alerted',
        triggeredKey: triggerKey,
        lastTriggeredAt: new Date(now).toISOString(),
      });

      this.store.recordAlertHistory({
        reminderId: reminder.id,
        title: reminder.title,
        triggerKey,
        recoveredAfterRestart: isMissedOnStartup,
        scheduledAt: reminder.scheduledAt,
      });

      changed = true;
      if (updated) {
        this.onDueReminder(updated, { recovered: isMissedOnStartup });
      }
    }

    if (changed && typeof this.onStateChanged === 'function') {
      this.onStateChanged();
    }
  }

  handleAction(id, action, minutes = 10) {
    const reminder = this.store.data.reminders.find((r) => r.id === id);
    if (!reminder) return null;

    if (action === 'snooze') {
      const safeMinutes = Math.max(1, Math.min(240, Number(minutes) || 10));
      const newScheduledAt = new Date(Date.now() + safeMinutes * 60 * 1000).toISOString();
      const updated = this.store.updateReminder(id, {
        scheduledAt: newScheduledAt,
        status: 'snoozed',
        triggeredKey: null,
        snoozeCount: (reminder.snoozeCount || 0) + 1,
      });
      this.onStateChanged?.();
      return updated;
    }

    if (action === 'complete' || action === 'dismiss') {
      const nextIso = getNextOccurrenceIso(reminder.scheduledAt, reminder.repeat);
      if (nextIso && reminder.repeat !== 'none') {
        const updated = this.store.updateReminder(id, {
          scheduledAt: nextIso,
          status: 'pending',
          triggeredKey: null,
          snoozeCount: 0,
        });
        this.onStateChanged?.();
        return updated;
      }

      const updated = this.store.updateReminder(id, {
        status: action === 'complete' ? 'completed' : 'dismissed',
      });
      this.onStateChanged?.();
      return updated;
    }

    return null;
  }
}

module.exports = { ReminderScheduler, buildTriggerKey, getNextOccurrenceIso };
