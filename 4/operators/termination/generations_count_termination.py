from core.interface import TerminationStrategy


class GenerationsCountTermination(TerminationStrategy):
    def __init__(self, generations_count: int, start_generation_idx: int = 0):
        self.generations_count = generations_count
        self.start_generation_idx = start_generation_idx

    def clone(self):
        return GenerationsCountTermination(self.generations_count, self.start_generation_idx)

    def should_terminate(self, population_snapshot):
        return population_snapshot.generation_idx - self.start_generation_idx + 1 >= self.generations_count

    def get_termination_text(self, population_snapshot):
        return None
        return f"Прошло заданное число поколений ({self.generations_count})"
