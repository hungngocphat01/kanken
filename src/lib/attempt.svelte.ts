import type { Task } from "./study";
import type { Stroke } from "./ink";

// Keep raw pointer samples outside Svelte's reactive state.
export class Attempt {
  readonly task: Task;
  ink: Stroke[][];
  order = $state<number[]>([]);
  revealed = $state(false);
  constructor(task: Task) {
    this.task = task;
    this.ink = task.ids.map(() => []);
  }
}
