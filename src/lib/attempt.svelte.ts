import type { Task } from "./study";
import type { Stroke } from "./ink";

// Keep raw pointer samples outside Svelte's reactive state.
export class Attempt {
  ink: Stroke[][];
  order = $state<number[]>([]);
  revealed = $state(false);
  constructor(task: Task) {
    this.ink = task.ids.map(() => []);
  }
}
