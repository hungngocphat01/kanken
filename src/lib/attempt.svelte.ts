import type { Task } from "./study";
import type { Stroke } from "./ink";
import type { InkHistory } from "./ink-history";

// Keep raw pointer samples outside Svelte's reactive state.
export class Attempt {
  readonly task: Task;
  ink: Stroke[][];
  history = $state<InkHistory>({ lifts: [], groupNext: true });
  revealed = $state(false);
  constructor(task: Task) {
    this.task = task;
    this.ink = task.ids.map(() => []);
  }
}
