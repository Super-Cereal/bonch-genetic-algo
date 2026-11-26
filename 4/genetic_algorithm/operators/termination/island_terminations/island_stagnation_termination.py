from typing import Optional

from core.interface import IslandTerminationStrategy


class IslandStagnationTermination(IslandTerminationStrategy):
    def __init__(self, stagnation_limit: int):
        self.stagnation_limit = stagnation_limit
        self._best_ever = float('-inf')
        self._stagnant_steps = 0

    def should_terminate(self, snapshots, step_idx):
        current_best = max(snapshot.best_individual.fitness for snapshot in snapshots)
        if current_best > self._best_ever:
            self._best_ever = current_best
            self._stagnant_steps = 0
        else:
            self._stagnant_steps += 1

        return self._stagnant_steps >= self.stagnation_limit

    def get_termination_text(self, snapshots, step_idx):
        return (f"Остановка: глобальный лучший результат {self._best_ever:.4f} "
                f"не улучшался {self._stagnant_steps} шагов (шаг {step_idx})")
