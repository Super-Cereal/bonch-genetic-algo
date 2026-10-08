from core.interface import TerminationStrategy


class StagnationTermination(TerminationStrategy):
    def __init__(self, stagnation_limit: int):
        self.stagnation_limit = stagnation_limit

    def clone(self):
        return StagnationTermination(self.stagnation_limit)

    def should_terminate(self, population_snapshot):
        return population_snapshot.stagnant_gens >= self.stagnation_limit

    def get_termination_text(self, population_snapshot):
        return f"Остановка: нет улучшения {population_snapshot.stagnant_gens} поколений (поколение {population_snapshot.generation_idx})"
