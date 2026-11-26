import numpy as np

from core.interface import CrossoverStrategy


class UniformCrossover(CrossoverStrategy):
    """Равномерное скрещивание: каждый ген потомок берёт у одного из
    родителей с вероятностью swap_probability.

    Подходит для хромосом, где порядок генов не несёт смысла (например,
    расписание: ген i — назначение i-го занятия), поэтому одноточечное
    скрещивание здесь давало бы лишнюю зависимость от нумерации генов.
    """

    def __init__(self, crossover_rate: float, swap_probability: float = 0.5):
        self.crossover_rate = crossover_rate
        self.swap_probability = swap_probability

    def clone(self):
        return UniformCrossover(self.crossover_rate, self.swap_probability)

    def crossover(self, chromosome1, chromosome2):
        child1, child2 = self.crossover_many(
            np.asarray([chromosome1]), np.asarray([chromosome2]))
        return child1[0], child2[0]

    def crossover_many(self, chromosomes1: np.ndarray, chromosomes2: np.ndarray):
        parents1 = np.asarray(chromosomes1)
        parents2 = np.asarray(chromosomes2)

        crossed = np.random.random(len(parents1)) < self.crossover_rate
        swap = (np.random.random(parents1.shape) < self.swap_probability) & crossed[:, None]

        children1 = np.where(swap, parents2, parents1)
        children2 = np.where(swap, parents1, parents2)
        return children1, children2
