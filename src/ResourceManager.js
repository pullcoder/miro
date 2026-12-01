// Three.js GPU 자원(geometry, material, texture, light 등)의 소유권과 해제
//
// 자원은 이름 붙은 스코프에 등록합니다. 스코프 단위로 한 번에 해제하므로
// 여러 메시가 공유하는 재질을 중복 해제하거나 빠뜨리는 일이 없습니다.
//   - 'maze-shared' : 모든 난이도가 공유하는 벽 재질·텍스처 (게임 종료 시 해제)
//   - 'maze-level'  : 난이도를 바꿀 때마다 다시 만드는 메시 자원
//   - 'env-shared'  : 하늘·지면 등 환경 공용 자원
//   - 'environment' : 계절을 바꿀 때마다 다시 만드는 나무·동굴·파티클

export class ResourceManager {
  #scopes = new Map();

  track(scope, resource) {
    if (!resource) return resource;
    if (!this.#scopes.has(scope)) this.#scopes.set(scope, new Set());
    this.#scopes.get(scope).add(resource);
    return resource;
  }

  // 특정 스코프에 등록하는 단축 함수를 돌려줍니다.
  scoped(scope) {
    return (resource) => this.track(scope, resource);
  }

  disposeScope(scope) {
    const set = this.#scopes.get(scope);
    if (!set) return;
    for (const resource of set) resource.dispose?.();
    set.clear();
  }

  // 그룹의 자식을 모두 떼어낸 뒤 해당 스코프 자원을 해제합니다.
  clearGroup(group, scope) {
    group.clear();
    this.disposeScope(scope);
  }

  disposeAll() {
    for (const scope of this.#scopes.keys()) this.disposeScope(scope);
    this.#scopes.clear();
  }
}
