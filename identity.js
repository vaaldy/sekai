import { closeOverlay, focused, panes, run, setShared, shared, spaces, window } from "herdr";


export const identity = {
  queueFocusSync(cx) {
    if (this.focusSyncQueued) return;
    this.focusSyncQueued = true;
    cx.timer.after(0, next => {
      this.focusSyncQueued = false;
      this.syncFocus(next);
    });
  },

  observeFocus(cx) {
    const s = focused();
    const signal = JSON.stringify([s?.space, s?.tab, s?.pane, s?.terminal, shared("sekai.portalRequest")?.id, shared("sekai.focusRequest")?.id]);
    if (signal === this.lastFocusSignal) return;
    this.lastFocusSignal = signal;
    this.queueFocusSync(cx);
  },

  selectWorkspace(cx, space) {
    this.choosingSpace = false;
    if (space?.active) {
      this.workspaceTrip = null;
      this.handle.focus();
      return;
    }
    if (!this.isLayout) {
      this.workspaceTrip = { target: space?.id, previous: space ? null : spaces().map(s => s.id), expires: Date.now() + 5000 };
    }
    if (space) run("space.select", { id: space.id });
    else run("space.new");
    this.queueFocusSync(cx);
  },

  finishWorkspaceTrip(selection) {
    const trip = this.workspaceTrip;
    if (!trip) return;
    if (Date.now() > trip.expires) { this.workspaceTrip = null; return; }
    const space = spaces().find(s => s.active);
    if (!space || selection?.space !== space.id || (trip.target ? space.id !== trip.target : trip.previous.includes(space.id))) return;
    this.workspaceTrip = null;
    const local = panes().filter(p => space.tabs.some(t => t.id === p.tab));
    const candidates = local.filter(p => p.mod === "sekai");
    const target = local.find(p => /^sekai-pin-v\d+-\d+-\d+$/.test(p.mod)) ?? candidates.find(p => p.pane === selection.pane) ?? candidates[0];
    if (target) {
      setShared("sekai.focusRequest", { id: `${Date.now()}-${Math.random()}`, worldId: space.id, pane: target.pane, tab: target.tab, expires: Date.now() + 2000 });
      run("pane.focus", { pane: target.pane });
    } else run("tab.new", { name: "Sekai", space: space.id, mod: "sekai", props: { worldId: space.id } });
  },

  bindIdentity(selection, ownsInput = false) {
    const all = spaces();
    if (this.isLayout) {
      const activeSpace = all.find(s => s.active)?.id ?? selection?.space ?? this.worldId;
      if (!activeSpace) return;
      const prevWorld = this.worldId;
      if (activeSpace !== prevWorld) {
        if (prevWorld) {
          this.saveWorldState(Date.now(), true);
          this.closeWorldDialogs();
          this.lastAgentTerminal = null;
          this.pendingCommandCenter = 0;
          this.fishing = null;
          this.fishReward = null;
          this.choosingAgent = this.choosingSpace = false;
          this.keys.clear();
          this.shiftHeld = false;
          this.initAgentNpcs();
        }
        this.wasActive = false;
        this.worldId = activeSpace;
        if (this.loadStash) this.loadStash();
        if (this.loadWorldState) this.loadWorldState();
      }
      return;
    }
    const tabs = this.worldId ? all.find(s => s.id === this.worldId)?.tabs ?? [] : null;
    const candidates = panes().filter(p => p.mod === "sekai" && (!tabs || tabs.some(t => t.id === p.tab)));
    const own = this.pane ? candidates.find(p => p.pane === this.pane) : ownsInput ? candidates.find(p => p.pane === selection?.pane) : candidates.length === 1 ? candidates[0] : null;
    if (!own) return;
    const prevWorld = this.worldId;
    this.pane = own.pane;
    this.tabId = own.tab;
    this.worldId = all.find(s => s.tabs.some(t => t.id === own.tab))?.id ?? this.worldId;
    if (this.worldId !== prevWorld) {
      this.fishing = null;
      this.fishReward = null;
      this.keys?.delete("f");
      if (this.loadStash) this.loadStash();
      if (this.loadWorldState) this.loadWorldState();
    }
  },

  syncFocus(cx) {
    const selection = focused();
    this.finishWorkspaceTrip(selection);
    this.bindIdentity(selection);
    const active = this.isLayout
      ? Boolean(this.worldId && window()?.visible !== false)
      : Boolean(this.pane && selection?.pane === this.pane && window()?.visible !== false);
    if (!this.isLayout && this.terminalDialog && !active && !(selection?.pane == null && selection?.tab === this.tabId && selection?.terminal === this.terminalDialog.terminal)) {
      closeOverlay(this.terminalDialog.id);
      this.terminalDialog = null;
    }
    if (!this.isLayout && this.changesDialog && !active) {
      closeOverlay(this.changesDialog.id);
      this.changesDialog = null;
    }
    if (active) {
      const context = shared("sekai.worldContext");
      if (context?.instanceId !== this.instanceId || context?.worldId !== this.worldId || context?.isLayout !== Boolean(this.isLayout)) {
        setShared("sekai.worldContext", { instanceId: this.instanceId, isLayout: Boolean(this.isLayout), pane: this.pane, tab: this.tabId, worldId: this.worldId });
      }
      if (!this.wasActive) this.focusAttempts = 3;
    }
    if (active && this.pendingCommandCenter && !this.terminalDialog) {
      if (Date.now() > this.pendingCommandCenter) {
        this.pendingCommandCenter = 0;
        this.message = "";
        cx.notify();
      } else {
        const command = this.findCommandAgent();
        if (command) {
          this.pendingCommandCenter = 0;
          this.message = "";
          this.openAgent(command, cx);
          this.wasActive = false;
          return;
        }
      }
    }
    if (this.consumePortal(selection, cx)) {
      this.wasActive = false;
      if (!this.terminalDialog && !this.changesDialog) this.queueFocusSync(cx);
      return;
    }
    const request = shared("sekai.focusRequest");
    if (active && request && (this.isLayout ? request.isLayout && request.worldId === this.worldId : request.pane === this.pane && request.tab === selection.tab) && (!request.instanceId || request.instanceId === this.instanceId) && request.expires >= Date.now() && request.id !== this.lastFocusRequest) {
      this.lastFocusRequest = request.id;
      if (request.overlaySession === this.terminalDialog?.session) this.terminalDialog = null;
      if (request.changesSession === this.changesDialog?.session) this.changesDialog = null;
      if (!this.terminalDialog && !this.changesDialog) { this.focusAttempts = 3; this.handle.focus(); }
    }
    if (active && !this.terminalDialog && !this.changesDialog && this.focusAttempts > 0) {
      if (this.handle.is_focused()) this.focusAttempts = 0;
      else { this.focusAttempts--; this.handle.focus(); cx.notify(); }
    } else if (!active && this.wasActive) { this.keys.clear(); this.shiftHeld = false; }
    this.wasActive = active;
  }
};
