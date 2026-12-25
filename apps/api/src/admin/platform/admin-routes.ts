import { RequestMethod, type INestApplication, type Type } from '@nestjs/common';
import { GUARDS_METADATA, METHOD_METADATA, PATH_METADATA } from '@nestjs/common/constants';
import { ModulesContainer } from '@nestjs/core';
import { CrossSiteGuard } from './cross-site.guard';
import { PERMISSION_KEY, StaffGuard } from './staff.guard';

/** Controllers from before the shared contracts. Each leaves this list at its module's cut-over. */
const WITHOUT_CONTRACT = ['AdminController', 'AdminCatalogController'];

interface AdminRoute {
  name: string;
  controller: Type;
  handler: object;
}

function controllersOf(app: INestApplication): Type[] {
  const modules = [...app.get(ModulesContainer).values()];
  return modules.flatMap((module) =>
    [...module.controllers.values()].map((wrapper) => wrapper.metatype as Type),
  );
}

const joined = (...parts: string[]) =>
  `/${parts
    .flatMap((part) => part.split('/'))
    .filter(Boolean)
    .join('/')}`;

function adminRoutesOf(controller: Type): AdminRoute[] {
  const base: string = Reflect.getMetadata(PATH_METADATA, controller) ?? '';
  const prototype = controller.prototype as Record<string, object>;
  return Object.getOwnPropertyNames(prototype).flatMap((property) => {
    const handler = prototype[property];
    const method: RequestMethod | undefined =
      property === 'constructor' ? undefined : Reflect.getMetadata(METHOD_METADATA, handler);
    if (method === undefined) return [];
    const path = joined(base, Reflect.getMetadata(PATH_METADATA, handler));
    if (!path.startsWith('/admin')) return [];
    return [{ name: `${RequestMethod[method]} ${path}`, controller, handler }];
  });
}

function problemsOf(route: AdminRoute, schemas: object): string[] {
  const { name, controller, handler } = route;
  const guards: unknown[] = Reflect.getMetadata(GUARDS_METADATA, controller) ?? [];
  const permission =
    Reflect.getMetadata(PERMISSION_KEY, handler) ?? Reflect.getMetadata(PERMISSION_KEY, controller);
  const needsSchema = !WITHOUT_CONTRACT.includes(controller.name);
  return [
    !guards.includes(StaffGuard) && `${name}: no staff guard`,
    !guards.includes(CrossSiteGuard) && `${name}: no cross-site guard`,
    !permission && `${name}: no permission`,
    needsSchema && !Object.hasOwn(schemas, name) && `${name}: no response schema`,
  ].filter((problem): problem is string => Boolean(problem));
}

/** What is wrong with the running app's admin routes, for the spec that walks them. */
export function adminRouteProblems(app: INestApplication, schemas: object): string[] {
  const routes = controllersOf(app).flatMap(adminRoutesOf);
  const served = new Set(routes.map((route) => route.name));
  const unserved = Object.keys(schemas).filter((name) => !served.has(name));
  return [
    ...routes.flatMap((route) => problemsOf(route, schemas)),
    ...unserved.map((name) => `${name}: in the manifest only`),
  ];
}
