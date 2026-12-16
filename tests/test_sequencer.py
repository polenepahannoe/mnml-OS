import random
import unittest

from mnml.sequencer import Trigger, euclidean, render


def grid(pattern):
    return "".join("x" if hit else "." for hit in pattern)


class EuclideanTests(unittest.TestCase):
    def test_known_rhythms(self):
        self.assertEqual(grid(euclidean(3, 8)), "x..x..x.")
        self.assertEqual(grid(euclidean(5, 16)), "x...x..x..x..x..")
        self.assertEqual(grid(euclidean(0, 4)), "....")
        self.assertEqual(grid(euclidean(4, 4)), "xxxx")

    def test_rotation_is_circular_and_positive_is_later(self):
        self.assertEqual(grid(euclidean(3, 8, 1)), ".x..x..x")
        self.assertEqual(grid(euclidean(3, 8, -1)), "..x..x.x")
        self.assertEqual(euclidean(3, 8, 17), euclidean(3, 8, 1))

    def test_every_window_is_balanced(self):
        # Equal-length windows, including those crossing the loop boundary,
        # must differ by at most one hit.
        for steps in range(1, 33):
            for pulses in range(steps + 1):
                with self.subTest(steps=steps, pulses=pulses):
                    pattern = euclidean(pulses, steps)
                    self.assertEqual(len(pattern), steps)
                    self.assertEqual(sum(pattern), pulses)
                    loop = pattern * 2
                    for width in range(1, steps):
                        counts = [sum(loop[i:i + width]) for i in range(steps)]
                        self.assertLessEqual(max(counts) - min(counts), 1)

    def test_invalid_inputs(self):
        for args in [(-1, 4), (5, 4), (0, 0), (0, -2)]:
            with self.assertRaises(ValueError):
                euclidean(*args)
        for args in [(True, 8), (2, 4.5), (1, 4, 1.5)]:
            with self.assertRaises(TypeError):
                euclidean(*args)


class TriggerTests(unittest.TestCase):
    def test_probability_endpoints_and_rests(self):
        pattern = euclidean(3, 8)
        rules = {0: Trigger(0), 1: Trigger(1), 3: Trigger(1)}
        for cycle in range(1, 10):
            hits = render(pattern, seed=4, cycle=cycle, rules=rules)
            self.assertEqual(grid(hits), "...x..x.")
        self.assertEqual(render(pattern, seed=0, cycle=1), pattern)

    def test_cycle_phase_repeats_across_wrap(self):
        rules = {0: Trigger(on=2, every=3)}
        hits = [render((True,), seed=0, cycle=i, rules=rules)[0] for i in range(1, 9)]
        self.assertEqual(grid(hits), ".x..x..x")

    def test_fill_cycle_and_probability_must_all_pass(self):
        rules = {
            0: Trigger(on=2, every=2, fill=True),
            1: Trigger(fill=False),
            2: Trigger(0, fill=True),
        }
        for cycle, fill, expected in [(1, True, "...x"), (2, True, "x..x"), (2, False, ".x.x")]:
            hits = render((True,) * 4, seed=1, cycle=cycle, rules=rules, fill=fill)
            self.assertEqual(grid(hits), expected)

    def test_seed_replay_and_random_access(self):
        rules = dict.fromkeys(range(8), Trigger(0.5))
        state = random.getstate()
        for seed, cycle, expected in [
            (23, 1, "x.x.x.xx"),
            (23, 2, "..xx...x"),
            (24, 1, "xx..x.x."),
            (23, 1, "x.x.x.xx"),
        ]:
            hits = render((True,) * 8, seed=seed, cycle=cycle, rules=rules)
            self.assertEqual(grid(hits), expected)
        self.assertEqual(random.getstate(), state)

    def test_edits_do_not_shift_later_draws(self):
        rules = dict.fromkeys(range(8), Trigger(0.5))
        before = render((True,) * 8, seed=23, cycle=1, rules=rules)
        rules[1] = Trigger(fill=True)
        after = render((False,) + (True,) * 7, seed=23, cycle=1, rules=rules)
        self.assertEqual(after[2:], before[2:])

    def test_invalid_rules(self):
        for chance in [-0.01, 1.01, float("nan"), float("inf")]:
            with self.assertRaises(ValueError):
                Trigger(chance)
        for on, every in [(0, 2), (3, 2), (1, 0)]:
            with self.assertRaises(ValueError):
                Trigger(on=on, every=every)
        for kwargs in [dict(probability=True), dict(every=1.5), dict(fill=1)]:
            with self.assertRaises(TypeError):
                Trigger(**kwargs)

    def test_invalid_render_requests(self):
        for pattern in [(), (1, 0)]:
            with self.assertRaises(ValueError):
                render(pattern, seed=0, cycle=1)
        for step in [-1, 2]:
            with self.assertRaises(ValueError):
                render((True, False), seed=0, cycle=1, rules={step: Trigger()})
        with self.assertRaises(ValueError):
            render((True,), seed=0, cycle=0)
        with self.assertRaises(TypeError):
            render((True,), seed=None, cycle=1)
        with self.assertRaises(TypeError):
            render((True,), seed=0, cycle=1, rules={0: 0.5})
