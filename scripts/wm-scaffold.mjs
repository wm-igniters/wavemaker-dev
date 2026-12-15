#!/usr/bin/env node
// Creates a new WaveMaker-compatible page or partial outside Studio, following the exact file layout,
// class/selector naming and registration the code generator uses. Pure Node, idempotent (refuses to overwrite).
//
// Usage:
//   node wm-scaffold.mjs --app <appRoot> --page <Name> [--like <ExistingPage>] [--title "Title"]
//                        [--secure | --public] [--nav-action] [--dry-run]
//   node wm-scaffold.mjs --app <appRoot> --partial <Name> [--dry-run]
//
// --like     copies the page shell (header / left panel / footer partial containers, layout attributes)
//            of an existing page; defaults to the app homePage. Content area starts empty.
// --secure   adds the AuthGuard (default when security is enabled in the app); --public omits it.
// --nav-action  also adds an App-level navigation action "goToPage_<Name>" (Actions.goToPage_<Name>.invoke()).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { read, projectProperties } from './lib/wm-project.mjs';

const args = process.argv.slice(2);
const opt = (n) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : undefined; };
const has = (n) => args.includes(n);
if (has('--help') || (!opt('--page') && !opt('--partial'))) {
  console.log('Usage: node wm-scaffold.mjs --app <appRoot> (--page <Name> [--like <Page>] [--title T] [--secure|--public] [--nav-action] | --partial <Name>) [--dry-run]');
  process.exit(has('--help') ? 0 : 1);
}
const appRoot = path.resolve(opt('--app') || process.cwd());
const APP = path.join(appRoot, 'src/app');
if (!fs.existsSync(path.join(appRoot, 'angular.json')) || !fs.existsSync(APP)) { console.error('Not a WaveMaker Angular app root.'); process.exit(1); }
const HERE = path.dirname(fileURLToPath(import.meta.url));
const SELECTORS = JSON.parse(fs.readFileSync(path.join(HERE, 'data/selectors.json'), 'utf8'));
const dry = has('--dry-run');
const writes = [];
const out = (file, content) => writes.push([file, content]);

const name = opt('--page') || opt('--partial');
const isPage = !!opt('--page');
if (!/^[A-Za-z][A-Za-z0-9_]*$/.test(name)) { console.error(`Invalid name "${name}". Use letters, digits and "_" (must start with a letter).`); process.exit(1); }
const Cls = name.charAt(0).toUpperCase() + name.slice(1) + 'Component';
const dir = path.join(APP, isPage ? 'pages' : 'partials', name);
if (fs.existsSync(dir)) { console.error(`${path.relative(appRoot, dir)} already exists – refusing to overwrite.`); process.exit(1); }
const allNames = ['pages', 'partials', 'prefabs'].flatMap(f => fs.existsSync(path.join(APP, f)) ? fs.readdirSync(path.join(APP, f)) : []);
if (allNames.some(n => n.toLowerCase() === name.toLowerCase())) { console.error(`A page/partial/prefab named "${name}" (case-insensitive) already exists. Names must be unique: CSS scoping lower-cases them.`); process.exit(1); }

/** Compute the component imports a template needs, using the runtime selector catalog. */
function importsFor(html) {
  const used = new Set();
  for (const m of html.matchAll(/<([a-z][a-z0-9-]*)((?:\s+[^\s=>]+(?:=(?:"[^"]*"|\'[^\']*\'|[^\s>"\']+))?)*)\s*\/?>/g)) {
    if (SELECTORS[`<${m[1]}>`]) used.add(`<${m[1]}>`);
    for (const a of m[2].matchAll(/\s\*?(wm[A-Z][A-Za-z]*|partialContainer|accessroles|lazyLoad)(?=[\s=>]|$)/g)) used.add(a[1]);
  }
  const list = [];
  const push = (n, f) => { if (!list.some(x => x.name === n && x.from === f)) list.push({ name: n, from: f }); };
  if (used.has('partialContainer')) { push('PartialParamHandlerDirective', '@wm/components/base'); push('PartialContainerDirective', '@wm/components/base'); }
  for (const u of used) {
    if (u === 'partialContainer' || ['wmImageCache', 'wmSmoothscroll', 'wmPopover', 'wmLiveActions'].includes(u)) continue;
    const c = SELECTORS[u];
    if (!c) { console.warn(`! unknown selector ${u} – add its import manually`); continue; }
    if (u === '<wm-input>') c.forEach(x => push(x.name, x.from)); else push(c[0].name, c[0].from);
  }
  return list;
}
const importLines = (list) => list.map(i => `import { ${i.name} as WM_${i.name} } from '${i.from}';`).join('\n');
const moduleList = (list) => list.map(i => `WM_${i.name}`).join(',\n\t');
const partialRefs = (html) => [...new Set([...html.matchAll(/\spartialContainer\b[^>]*?\scontent="([A-Za-z_]\w*)"/g)].map(m => m[1]))]
  .filter(p => fs.existsSync(path.join(APP, 'partials', p)));
const pCls = (p) => p.charAt(0).toUpperCase() + p.slice(1) + 'Component';

const SCRIPT_HEADER = (obj) => `export const initScript = (${obj === 'Page' ? 'Page, App, Utils' : 'Partial, App, Utils'}) => {
    /*
     * Use App.getDependency for Dependency Injection
     * eg: var DialogService = App.getDependency('DialogService');
     */

    /* perform any action on widgets/variables within this block */
    ${obj}.onReady = function() {
        /*
         * variables can be accessed through '${obj}.Variables' property here
         * e.g. to get dataSet in a staticVariable named 'loggedInUser' use following script
         * ${obj}.Variables.loggedInUser.getData()
         *
         * widgets can be accessed through '${obj}.Widgets' property here
         * e.g. to get value of text widget named 'username' use following script
         * '${obj}.Widgets.username.datavalue'
         */
    };

}
`;
const VARS = `export const variables = {}\n\nexport const getVariables = () => JSON.parse(JSON.stringify(variables))\n`;
const EXPRS = `export const expressionData = {\n\n};`;

if (isPage) {
  const props = projectProperties(appRoot);
  const like = opt('--like') || props.homePage;
  const likeHtml = like && read(path.join(APP, 'pages', like, `${like}.component.html`));
  const title = opt('--title') || name;
  let html;
  if (likeHtml && /@if \(compilePageContent\) \{[\s\S]*\{\{onPageContentReady\(\)\}\}\}/.test(likeHtml)) {
    html = likeHtml
      .replace(/(@if \(compilePageContent\) \{)[\s\S]*(\{\{onPageContentReady\(\)\}\}\})/, `$1\n            <div wmContainer partialContainer wmSmoothscroll="false"  name="container1"></div>\n        $2`)
      .replace(/\spagetitle="[^"]*"/, ` pagetitle="${title.replace(/"/g, '&quot;')}"`)
      .replace(/\sscripts-to-load="[^"]*"/, '');
  } else {
    html = `<div wmPage #wm_page1="wmPage" data-role="pageContainer" [attr.aria-label]="wm_page1.arialabel"  name="page1" pagetitle="${title}">
    <main wmContent data-role="page-content" role="main"  name="content1">
        <div wmPageContent  wmSmoothscroll="false"  columnwidth="12" name="page_content1"><ng-container >@if (compilePageContent) {
            <div wmContainer partialContainer wmSmoothscroll="false"  name="container1"></div>
        {{onPageContentReady()}}}</ng-container></div>
    </main>
</div>
`;
  }
  const imps = importsFor(html);
  const parts = partialRefs(html);
  const ts = `import { Component, ViewEncapsulation, NO_ERRORS_SCHEMA, ChangeDetectionStrategy } from '@angular/core';
import { UserDefinedExecutionContext } from '@wm/core';
import { initScript } from './${name}.component.script';
import { getVariables } from './${name}.component.variables';
import { expressionData } from './${name}.component.expressions';
import { CommonModule } from '@angular/common';
import { BasePageComponent } from '@wm/runtime/base';

${importLines(imps)}

${parts.map(p => `import { ${pCls(p)} as Partial${pCls(p)}} from '../../partials/${p}/${p}.component';`).join('\n')}


const requiredComponentModules = [
    ${moduleList(imps)}
];

const requiredCustomWidgetComponents= [

]

const requiredPartialModules: any[] = [
    ${parts.map(p => `Partial${pCls(p)}`).join(',\n\t')}
];

@Component({
    changeDetection: ChangeDetectionStrategy.Eager,
    selector: 'app-page-${name}',
    templateUrl: './${name}.component.html',
    styleUrls: ['./${name}.component.css'],
    encapsulation: ViewEncapsulation.None,
    providers: [
        {
            provide: UserDefinedExecutionContext,
            useExisting: ${Cls}
        }
    ],
    standalone: true,
    imports: [
        ...requiredComponentModules,
        ...requiredPartialModules,
        ...requiredCustomWidgetComponents,
        CommonModule,
    ],
})
export class ${Cls} extends BasePageComponent {

    override pageName = '${name}';
    [key: string]: any;

    constructor() {
        super();
        super.init();
    }

    getVariables() {
        return getVariables();
    }

    evalUserScript(Page, App, Utils) {
        initScript(Page, App, Utils);
    }

    getExpressions() {
        return expressionData;
    }

}
`;
  out(path.join(dir, `${name}.component.html`), html);
  out(path.join(dir, `${name}.component.ts`), ts);
  out(path.join(dir, `${name}.component.css`), '\n');
  out(path.join(dir, `${name}.component.script.js`), SCRIPT_HEADER('Page'));
  out(path.join(dir, `${name}.component.variables.ts`), VARS);
  out(path.join(dir, `${name}.component.expressions.ts`), EXPRS);

  // ---- route
  const routesFile = path.join(APP, 'app.routes.ts');
  const routes = read(routesFile);
  const secure = has('--public') ? false : (has('--secure') || !!props.securityEnabled);
  if (secure && !/\bAuthGuard\b/.test(routes.split('export const routes')[0])) { console.error('--secure requested but AuthGuard is not imported in app.routes.ts (security is disabled in this app).'); process.exit(1); }
  const block = `            {
                path: "${name}",
                pathMatch: "full",
                loadComponent: () =>
                    import("./pages/${name}/${name}.component").then(
                        m => m.${Cls}
                    ),${secure ? '\n                canActivate: [route => inject(AuthGuard).canActivate(route)],' : '\n'}
                data: {
                    pageName: "${name}"
                },
                canDeactivate: [
                    (
                        component: CanComponentDeactivate,
                        currentRoute: ActivatedRouteSnapshot,
                        currentState: RouterStateSnapshot,
                        nextState: RouterStateSnapshot
                    ) =>
                        inject(CanDeactivateNgPageGuard).canDeactivate(
                            component,
                            currentRoute,
                            currentState,
                            nextState
                        )
                ]
            }`;
  const anchor = /\}\n(\s*)\]\n(\s*)\},\n(\s*)\{\n(\s*)path: "\*\*"/;
  if (!anchor.test(routes)) { console.error('Could not find the end of the page routes (before path "**") in app.routes.ts – add the route manually (see references/routing-and-navigation.md).'); process.exit(1); }
  out(routesFile, routes.replace(anchor, (m) => m.replace(/^\}\n/, `},\n${block}\n`)));

  // ---- optional navigation action
  if (has('--nav-action')) {
    const vf = path.join(APP, 'app.component.variables.ts');
    const v = read(vf);
    const an = `goToPage_${name}`;
    if (v.includes(`"${an}"`)) console.log(`= ${an} already exists`);
    else {
      const entry = `  "${an}" : {
    "_id" : "wm-${an}-wm.NavigationAction-${Date.now()}",
    "name" : "${an}",
    "owner" : "App",
    "category" : "wm.NavigationAction",
    "dataBinding" : [ {
      "target" : "pageName",
      "value" : "${name}",
      "type" : "string"
    } ],
    "operation" : "gotoPage",
    "pageName" : "${name}",
    "dataSet" : [ ],
    "pageTransitions" : "none"
  },
`;
      const idx = v.indexOf('export const variables = {\n') + 'export const variables = {\n'.length;
      if (idx < 'export const variables = {\n'.length) { console.error('Unexpected app.component.variables.ts format – add the action manually.'); process.exit(1); }
      out(vf, v.slice(0, idx) + entry + v.slice(idx));
    }
  }
} else {
  const html = `<section wmPartial data-role="partial"  name="partial1"><ng-container >@if (compileContent) {
    <div wmContainer partialContainer wmSmoothscroll="false"  name="container1"></div>
}</ng-container></section>
`;
  const imps = importsFor(html);
  const ts = `import { Component, Injector, Optional, ViewEncapsulation, ChangeDetectionStrategy } from '@angular/core';
import { UserDefinedExecutionContext } from '@wm/core';
import { initScript } from './${name}.component.script';
import { getVariables } from './${name}.component.variables';
import { expressionData } from './${name}.component.expressions';
import { AppRef, BasePartialComponent } from '@wm/runtime/base';
import { CommonModule } from '@angular/common';
${importLines(imps)}


const requiredComponentModules = [
    ${moduleList(imps)}
];

const requiredPartialModules: any[] = [

];


@Component({
    changeDetection: ChangeDetectionStrategy.Eager,
    selector: 'app-partial-${name}',
    templateUrl: './${name}.component.html',
    styleUrls: ['./${name}.component.css'],
    encapsulation: ViewEncapsulation.None,
    providers: [
        {
            provide: UserDefinedExecutionContext,
            useExisting: ${Cls}
        }
    ],
    standalone: true,
    imports: [
        ...requiredComponentModules,
        ...requiredPartialModules,
        CommonModule
    ],
})
export class ${Cls} extends BasePartialComponent {

    override partialName = '${name}';
    [key: string]: any;


    constructor() {
        super();
        super.init();
    }

    getVariables() {
        return getVariables();
    }

    evalUserScript(Partial: BasePartialComponent, App: AppRef, Utils: any) {
        initScript(Partial, App, Utils);
    }

    getExpressions() {
        return expressionData;
    }

}
`;
  out(path.join(dir, `${name}.component.html`), html);
  out(path.join(dir, `${name}.component.ts`), ts);
  out(path.join(dir, `${name}.component.css`), '\n');
  out(path.join(dir, `${name}.component.script.js`), SCRIPT_HEADER('Partial'));
  out(path.join(dir, `${name}.component.variables.ts`), VARS);
  out(path.join(dir, `${name}.component.expressions.ts`), EXPRS);

  const lf = path.join(appRoot, 'src/framework/util/lazy-module-routes.ts');
  const l = read(lf);
  const entry = `    ${name}: {
        loadComponent: () =>
            import("src/app/partials/${name}/${name}.component").then(
                m => m.${Cls}
            )
    }`;
  const m = l.match(/export const partialLazyModules = \{([\s\S]*?)\n\}/);
  if (!m) { console.error('partialLazyModules not found in lazy-module-routes.ts'); process.exit(1); }
  const body = m[1].trim() ? m[1].replace(/\s*$/, '') + ',\n' + entry : '\n' + entry;
  out(lf, l.replace(m[0], `export const partialLazyModules = {${body}\n}`));
}

for (const [f, c] of writes) {
  console.log(`${dry ? '(dry-run) ' : ''}${fs.existsSync(f) ? 'update' : 'create'}  ${path.relative(appRoot, f)}`);
  if (!dry) { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, c); }
}
if (!dry) console.log(`\nNext: add widgets (wm-transpile.mjs), variables, script; then run wm-expressions.mjs --component ${name} --write and wm-inspect.mjs.`);
