from core.interface import IslandTerminationStrategy


class MaxIslandGenerationsTermination(IslandTerminationStrategy):
    def __init__(self, max_generations: int):
        self.max_generations = max_generations

    def should_terminate(self, snapshots, step_idx):
        return max(snapshot.generation_idx for snapshot in snapshots) >= self.max_generations

    def get_termination_text(self, snapshots, step_idx):
        return f"Достигнуто максимальное число поколений на островах ({self.max_generations})"
