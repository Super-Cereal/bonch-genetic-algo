import numpy as np


class TspFitness:
    """Фитнес задачи коммивояжёра для пакета маршрутов.

    Матрица попарных расстояний считается один раз и переиспользуется
    для всех маршрутов поколения. При передаче в дочерний процесс она
    не сериализуется, а пересчитывается там при первом обращении.
    """

    def __init__(self, cities):
        self.cities = np.asarray(cities, dtype=float)
        self._distances: np.ndarray | None = None

    @property
    def distances(self) -> np.ndarray:
        if self._distances is None:
            diff = self.cities[:, None, :] - self.cities[None, :, :]
            self._distances = np.sqrt((diff ** 2).sum(axis=2))
        return self._distances

    def __call__(self, routes: np.ndarray) -> np.ndarray:
        routes_array = np.atleast_2d(np.asarray(routes, dtype=np.intp))
        next_cities = np.roll(routes_array, -1, axis=1)

        return -self.distances[routes_array, next_cities].sum(axis=1)

    def __getstate__(self):
        state = self.__dict__.copy()
        state['_distances'] = None
        return state
