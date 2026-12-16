"""Deterministic host-side step sequencing. Outputs booleans only."""

import random
from collections.abc import Mapping, Sequence
from dataclasses import dataclass


def _integer(name: str, value: int) -> None:
    if type(value) is not int:
        raise TypeError(f"{name} must be an integer")


def euclidean(pulses: int, steps: int, rotation: int = 0) -> tuple[bool, ...]:
    """Spread pulses over steps, starting on a hit. Positive rotation delays."""
    _integer("pulses", pulses)
    _integer("steps", steps)
    _integer("rotation", rotation)
    if steps < 1 or not 0 <= pulses <= steps:
        raise ValueError("require steps >= 1 and 0 <= pulses <= steps")

    # A hit occurs when adding pulses to a modulo-steps accumulator wraps.
    return tuple((i - rotation) * pulses % steps < pulses for i in range(steps))


@dataclass(frozen=True)
class Trigger:
    """Play on cycle A of every B cycles, optionally gated by fill and chance."""

    probability: float = 1.0
    on: int = 1
    every: int = 1
    fill: bool | None = None

    def __post_init__(self) -> None:
        _integer("on", self.on)
        _integer("every", self.every)
        if not 1 <= self.on <= self.every:
            raise ValueError("require 1 <= on <= every")
        if type(self.probability) not in (int, float):
            raise TypeError("probability must be a number")
        if not 0 <= self.probability <= 1:
            raise ValueError("probability must be between 0 and 1")
        if self.fill is not None and type(self.fill) is not bool:
            raise TypeError("fill must be True, False or None")

    def allows(self, cycle: int, fill: bool, draw: float) -> bool:
        return (
            (cycle - 1) % self.every == self.on - 1
            and (self.fill is None or self.fill == fill)
            and draw < self.probability
        )


def render(
    pattern: Sequence[bool],
    *,
    cycle: int,
    seed: int,
    rules: Mapping[int, Trigger] | None = None,
    fill: bool = False,
) -> tuple[bool, ...]:
    """Evaluate one one-based cycle. Rules use zero-based step indices."""
    _integer("cycle", cycle)
    _integer("seed", seed)
    if cycle < 1:
        raise ValueError("cycle must be positive")
    if type(fill) is not bool:
        raise TypeError("fill must be True or False")
    if not pattern or any(type(hit) is not bool for hit in pattern):
        raise ValueError("pattern must be a nonempty sequence of booleans")
    if rules is None:
        rules = {}
    for step, rule in rules.items():
        _integer("step", step)
        if not 0 <= step < len(pattern):
            raise ValueError("rule step outside pattern")
        if not isinstance(rule, Trigger):
            raise TypeError("each rule must be a Trigger")

    rng = random.Random(f"{seed}:{cycle}")
    result = []
    for step, hit in enumerate(pattern):
        # Consume a draw even on rests so editing one gate cannot shift the rest.
        draw = rng.random()
        rule = rules.get(step)
        result.append(hit and (rule is None or rule.allows(cycle, fill, draw)))
    return tuple(result)


def demo() -> None:
    """Render four loops with a fill on the last pass."""
    lanes = {
        "kick": (euclidean(4, 16), {}),
        "clap": (euclidean(2, 16, 4), {12: Trigger(on=2, every=2)}),
        "hats": (euclidean(8, 16, 1), {i: Trigger(0.65) for i in range(1, 16, 2)}),
        "bass": (euclidean(5, 16), {7: Trigger(fill=False), 13: Trigger(fill=True)}),
    }
    for cycle in range(1, 5):
        fill = cycle == 4
        print(f"Cycle {cycle}" + (" (fill)" if fill else ""))
        for seed, (name, (pattern, rules)) in enumerate(lanes.items()):
            hits = render(pattern, cycle=cycle, seed=seed, rules=rules, fill=fill)
            print(name, "".join("x" if hit else "." for hit in hits))


if __name__ == "__main__":
    demo()
