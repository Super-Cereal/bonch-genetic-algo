from core.interface import TerminationStrategy


class MaxGenerationsTermination(TerminationStrategy):
    def __init__(self, max_generations: int):
        self.max_generations = max_generations

    def clone(self):
        return MaxGenerationsTermination(self.max_generations)

    def should_terminate(self, population_snapshot):
        return population_snapshot.generation_idx >= self.max_generations

    def get_termination_text(self, population_snapshot):
        return f"Достигнуто максимальное число поколений ({self.max_generations})"
