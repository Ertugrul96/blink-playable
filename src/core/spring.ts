/** A damped spring that rests at 0. Kicks add up, so quick hits feel lively instead of restarting an animation. */
export class Spring {
  value = 0;
  private speed = 0;

  constructor(private readonly stiffness = 420, private readonly damping = 15) {}

  kick(power: number): void {
    this.speed += power;
  }

  update(seconds: number): number {
    // Small fixed steps keep it stable when a phone drops frames.
    for (let left = Math.min(seconds, 0.1); left > 0; left -= 0.008) {
      const step = Math.min(left, 0.008);
      this.speed += (-this.value * this.stiffness - this.speed * this.damping) * step;
      this.value += this.speed * step;
    }
    return this.value;
  }

  reset(): void {
    this.value = this.speed = 0;
  }
}
