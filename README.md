# Introduction

In the reading of this Terminal guide ~~no animals were harmed~~
use the Q and A keys to navigate the menus, and the arrow keys Home, End, PgUp,
and PgDn to navigate through content.

Terms and Definitions:

* Terminal - the name of this project.
* "Command" / "Program" - a JS-based user interface component.
* "Command Schema" - the contract and format specification for a component.

The Terminal looks like:

![Screenshot](https://github.com/istem/terminal/blob/main/screenshot.jpg?raw=true)

[You can try it here](https://istem.github.io/terminal/)

## Description

The Terminal is a TUI/CLI-style web interface designed for users who prefer the
good old-fashioned keyboard. It’s for those tired of clicking a mouse through
endless landing pages, icons, and drop-down menus, people who miss the tactile
experience of pressing physical keys with their own fingers and reading plain,
straight forward text. In essence, the Terminal serves as a platform for hosting
various interactive tools within a unified command-line interface.

You can create your own "commands" (programs) and extensions for the Terminal,
tailored to the specific needs and ideas of your own projects. Simply write a
small JS file "command" and install it into the Terminal.

Example of using a Terminal "command":

```bash
manual --export < https://example.com/README.md | less
```

This "command" fetches a document from the provided URL, exports it as JSON, and
displays it as text within the Terminal interface for you to view.

The Terminal includes several simple "commands" that serve as examples for
creating more complex ones. It also supports input/output operations, such as
loading files from the network or the user's device, interacting with the
clipboard (copy/paste), exporting data to the user's device, handling URLs, and
more (see the "Input/Output" section for details).

In short, you can use the Terminal as a foundation for a wide variety of
projects from basic utility tools for programmers or analysts to CLI-based
online stores or social networks.
But then again, who would actually need that? :)

## Requirements

The Terminal utilizes JS (ES2020) and CSS (CSS3) syntax, which have been
supported in browsers since mid-2020. Compatibility with older browsers is not
guaranteed, and no testing has been conducted for them.

For mobile devices that rely on a virtual keyboard, the Terminal includes a
basic set of on-screen control keys, positioned in a panel below the Terminal
window. While using them may still be somewhat inconvenient, they ensure that
the core functionality remains accessible.

> [!NOTE]
> Please note!

Using the Terminal on mobile devices with virtual keyboards and small screens is
extremely challenging.

## Installation

To enable the Terminal on your website, include the `terminal.bundle.js` script
and the `terminal.min.css` stylesheet on your page. 

```html
<link rel="stylesheet" type="text/css" href="terminal.min.css"/>
<script type="text/javascript" src="terminal.bundle.js"></script>
```

HTML code for the main component:

```html
<div id="wshell" class="terminal power">
	<pre id="shell"></pre>
</div>
```

### CSS

To display the terminal in an "on" (powered-on) state, use `power` CSS class.

Additional animation effects can be enabled or disabled using `eff` CSS class:

```html
<div id="wshell" class="terminal power eff">
```

The `clear` CSS class disables all CRT effects:

```html
<div id="wshell" class="terminal power clear">
```

To fix the terminal's position on the page, add the `fixed` CSS class:

```html
<div id="wshell" class="terminal power fixed">
```

To customize the visual appearance of the terminal window to match your
website's design, override the following styles:

```css
div.terminal {
	width: 640px; 
	height: 480px;
}
div.terminal pre {
	font-family: ui-monospace, 'Consolas', monospace; 
	font-size: 11px; 
	line-height: 18px;
}
div.terminal.fixed {
	left: 80px; 
	top: auto; 
	bottom: 70px;
}
```

The terminal also supports adaptive color schemes based on system settings
specifically - "light" and "dark" themes.

### JS

The `terminal.bundle.js` file includes the core scripts and the "commands"
available at the time of release, along with their automatic installation.

Additionally, the project repository contains a file named
`core.terminal.bundle.js`, which includes the core system files and a single
pre-installed "command" - `install` - that can be used to add further commands.

For details on handling files and configuring load paths, please refer to the
code provided in `boot.js`, available in the
[project's GitHub repo](https://github.com/istem/terminal/blob/main/terminal/boot.js).

Functionality related to the built-in UI, buttons, and similar elements can be
found in the `ui.js` script:
[ui.js](https://github.com/istem/terminal/blob/main/terminal/ui.js).

To set up a minimal version of the Terminal on an HTML page, you must include
the `Registry.js` file. Once that is done, you can activate the Terminal by
loading the core files using the loader built into the `Registry`:

```js
function install_core ( )
{
	const terminal_core =
	[
		'Terminal',
		'Lexer',
		'Shell',
		'StdIO',
		'Runner',
		'Command',
		'Validator',
		'HelpBuilder'
	];
	
	Registry.load.core (
	{
		names      : terminal_core,
		//oncomplete : install_ready
		//oncomplete : install_commands
	});
}
```

The `oncomplete` callback indicates that the Terminal is ready for activation.
Use a general event to notify other subscribers that it is ready:

```js
function install_ready ()
{
	document.dispatchEvent ( new CustomEvent ( 'terminal-ready' ) );
}
```

To add "commands" to the Terminal, register them via the `Registry`.
To get started, you only need to install one, essential command:

```js
function install_commands ()
{
	Registry.load.command (
	{
		names      : [ 'install' ],
		onload     : ( c, r ) => Registry.set ( c, r ),
		oncomplete : install_ready
	});
}
```

To register a list of available "commands" for the autocomplete feature within
`install`, use the following code, providing a list of the commands supported by
your project:

```js
Registry.keywords (
	'command_available',
	() => [ 'history', 'clear', 'reset', 'less' /*etc*/ ]
);
```

The path to the root directory is configured using this variable:

```js
Registry.path.root = '/path/to/terminal';
```

Further options for integration, installation, and configuration can be found in
the [project's source code on GitHub](https://github.com/istem/terminal).

# Terminal

The Terminal itself is a functional set of scripts that allow a user to interact
with input/output devices, display text-based information, and save the results
of their work.

The functionality of the "commands" will be covered in the section below.

The Terminal is activated using the following code:

```js
TRMNL = new Terminal ( "#shell", 'Greeting', closeCallback );

// enable "key-click" sound
TRMNL.clickclack = true;
```

Once you are finished using the Terminal, you can assist the garbage collector
by clearing the variable:

```js
TRMNL = null;
```

To activate a second Terminal instance for a different session, you should
reassign its `name` property and specify a new HTML element:

```js
Terminal.name = 'New Session';
TRMNL2 = new Terminal ( "#shell-2", '', closeCallback2 );
```

## Command Processing

The way a user enters "commands" generally mirrors the input behavior of a
standard CLI terminal, with the exception of certain features that are either
impossible to implement in a web-based version or simply not applicable.

"Commands" entered by the user are broken down into the following components:

```bash
command --options "args" < ispec | command > ospec | command ...
```

Where:

* **command** - the name of the "command"-"program"
* **--options** - command options
* **"args"** - arguments
* **<** - input redirection operator
* **ispec** - input specification
* **|** - pipe (stream) operator
* **>** - output redirection operator
* **ospec** - output specification

"Commands," "options," and "arguments" are defined according to "command schema"
(see below). The pipe operator redirects the buffered output of the preceding
"command" into the argument array of the following one. If the command produces
no output, the argument list will be empty. For more details on input/output,
see the following sections.

## Command Control

Execution of current "command" can be controlled via the following keystrokes:

* <kbd>ESC</kbd> - Standard interruption of execution;
  "command" may redefine its termination behavior
  by overriding the `escape()` method.
* <kbd>Ctrl+C</kbd> - Emergency interruption of execution;
  the "command" process is terminated unconditionally.

## Buffer

Output buffering is the primary mechanism for preserving the work of a
"command"-"program" so that its results can be streamed to subsequent "command"
redirected to I/O, or, if the stream concludes, displayed on the screen.

When a "command"-"program" is executed, it is allocated its own dedicated buffer
and screen output area.

In addition to the main buffer, a "command"-"program" can output text directly
to the screen area using two modes: standard and shadow.

## Screen

The screen area is organized on a line-by-line basis. Lines can be added or
replaced within the main "program" code block by specifying a line index. The
index is calculated starting from the bottom line of the current output.

Specifying an index equal to zero initiates the addition of a new line.

A "shadow" screen mode is also available; this allows the main output to be
preserved while the user interacts directly with data within the "program's"
interface.

All screen output generated in shadow mode is automatically cleared when the
screen returns to standard mode or when the "command"-"program" finishes
execution. To persist data or work results, use standard buffering.

## Input/Output

The following input/output operators are supported:

* **2>&1** – exports buffered data,
  including information output to the screen by a "command"-"program"
* **>** – exports only buffered data,
  without capturing information displayed on the screen
* **<** – imports data

Data can be exported to the clipboard, a new browser window, a file, or a URL.
Data can be imported from the clipboard, a file, or a specified URL.

There is no limit to the number of input/output operators that can be used.
In other words, it is possible, within a single command where you can specify an
import source - such as the user's clipboard, a file, or a URL - followed by an
export destination, which can also be the clipboard, a file, and/or a URL.

By default, the import/export source is the user's clipboard, using the
`text/plain` MIME type with UTF-8 encoding.

```bash
command <
command >
```

In the first case, text from the clipboard is passed as an argument to the
"command" before it is executed. In the second case, once the "command" has
finished running, its buffered output is copied to the user's clipboard.

You can also specify the MIME type for the imported or exported data as an
additional parameter.

For common MIME types, a shorthand syntax is supported:

```bash
crop < *.jpg raw > blank jpg
```

> Keyword `blank` means that the output should be opened into new browser window

As an illustrative example, consider a "command" called `crop` that crops an
image based on specified parameters (note, that you can write such a "command"
yourself and add it to the Terminal).

In the example above, the Terminal will prompt the user to select a file
matching the `*.jpg` pattern. Once a file is chosen, the command will receive
the following in its arguments:

```js
main ()
{
	const imageBuffer = this.cmd.args[0]; // <ArrayBuffer>
}
```

(since the `raw` MIME type was specified). After processing, the command returns
the result to its output buffer:

```js
main ()
{
	const imageBuffer = this.cmd.args[0]; // <ArrayBuffer>
	// ... processing
	this.buffer( newImageArrayBuffer ); 
	this.stop ();
}
```

Once the `crop` "program" has finished running, the Terminal will display the
processed image in a new browser window (`blank`) using the `image/jpeg` (`jpg`)
MIME type.

List of shorthand keywords for common MIME types:

| Shorthand | MIME Type |
| :--- | :--- |
| raw | application/octet-stream |
| text | text/plain; charset=utf-8 (default) |
| html | text/html; charset=utf-8 |
| cp1251 | text/plain; charset=windows-1251 |
| koi8r | text/plain; charset=koi8-r |
| dos | text/plain; charset=ibm866 |
| utf-16 | text/plain; charset=utf-16be |
| image | image/jpeg |
| jpg | image/jpeg |
| png | image/png |
| json | application/json |
| csv | application/csv |
| xml | application/xml |
| enc | application/x-www-form-urlencoded |

### Files

To import or export files, specify the filename (in `filename.ext` format) after
the input/output operator.
For imports, a mask such as `*` or `*.*` is sufficient.

```bash
command < *.txt
command > newdata.csv
```

If the file format differs from the default (plain text with UTF-8 encoding),
provide the MIME type (or its shorthand equivalent) as a second argument. 

```bash
command < *.txt dos
command > newdata.csv csv

command < *.txt "text/plain; charset=utf-16le"
command > newdata.js "application/javascript"
```

When loading a text file, if the user fails to specify an encoding and the
file’s encoding differs from the default, the Terminal will attempt to
automatically detect it by checking a list of common encodings.

### URLs

To import or export data via a URL, provide the full URL-formatted as
`https://domain.zn/path...` - after the input/output operator.

Import syntax:

```bash
command < https://domain.zn [METHOD] [MIME] [HEADERS...] [VARS...]
```

* **METHOD** - the request method (default GET)
* **MIME** - the expected response data type (default `text/plain`)
* **HEADERS** - additional headers
* **VARS** - additional variables

Specifying the method and/or MIME type is optional. However, the order of
arguments is critical; for instance, if the MIME type is placed before the
method, the data import will likely fail.

The same rule applies to the order of arguments when exporting data.

Export syntax (split across multiple lines for readability):

```bash
command > https://domain.zn
	[METHOD]
	[MIME]
	[VARNAME]
	[FILENAME]
	[HEADERS...]
	[VARS...]
```

When exporting buffered data from a "program" using the POST method, the
`Content-Type: multipart/form-data` is used (the same default used by web
browsers), with the variable name and filename specified for the data.  
That is: `POST[varname] = <data buffer>;`

* **METHOD** - the request method; default POST.
* **MIME** - the expected data type of the response; default `text/plain`.
* **VARNAME** - the variable name used to export the data file.
* **FILENAME** - the filename for the upload (default `data`).
* **HEADERS** - additional headers.
* **VARS** - additional variables.

The MIME type for the attached data file is always `application/octet-stream`.

* The request method can be one of the following:
  [ GET, POST, PUT, DELETE, HEAD, OPTIONS, CONNECT ].
* Headers are defined using the "Name: value" format,
  separated by a colon (`:`) - following the standard header syntax.
* Variables are defined using the "Name=value" format,
  separated by an equals sign (`=`).

A complete example of how to use all of this is provided below:

```bash
command > https://domain.zn
	POST
	text
	"file_picture"
	"image.jpg"
	"X-User-ID: 12345"
	"X-User-Name: John"
	"tag=horsy"
	"description=my little pony"
	"score=12"
```

The returned response from this example will be accepted as `text/plain` and
returned to the buffer for processing by the next command in the pipeline, or
for display on the screen.

> [!NOTE]
> Keep in mind that the browser may restrict requests to third-party URLs.

In general, both export and import operations support the inclusion of
additional headers and variables; however, if the Same Origin Policy is
violated, the browser will raise significant errors regarding such network
requests.

In any case, you can always proxy these requests through your own server to
bypass browser restrictions on requests from third-party sources.

# Commands

A "command" is an individual JS file functional component-designed for data
processing and interactive user engagement.

The output of one command can be passed as input to the next using a pipeline
operator.

The data manipulated by a "command" can be of any supported types by JavaScript.

Importing user data and exporting processed data is handled via input/output
operators.

"Commands" within a pipeline are executed sequentially; the execution of a
subsequent command requires the completion of the preceding one.

To create your own "commands" (components), you can use the generic "command"
template provided in the `template-command.js` file:

```js
/**
 * Command for Terminal Commands
 * 
 * @type <Command>
 */

Registry.put ( class Command_<commandName> extends Registry.Command
{
	static schema =
	{
		name : '<commandName>',
		// "command" schema (see description below)
	};

	main ()
	{
		// main program block, entry point
	}
});
```

The finished file should be named like the "command" (e.g., `<commandName>.js`)
and placed in the `/commands` directory. Once this is done, it can be installed
using the `install` command or via the main `Registry`.

## Schema

To ensure the command-line parser functions correctly and effectively and to
properly define options and arguments "schema" is used. In this schema, the
author of the "command"-"program" specifies the permitted option names, data
types, and other configuration settings.

Furthermore, the "schema" is used for the automatic generation of a "help"
command, as well as when a "command" is invoked with the `--help` option;
in short, it serves as a complete description of the "command's" interface.

Example of a "schema":

```js
	static schema =
	{
		name          : '<commandName>',
		description   : 'Program description',
		help          : 'Extended description for --help',
		version       : '1.0',
		multipleFirstArg : false,
		unknownOption : 'strict',
		options:  {
			p   : {
				type: "boolean",
				name: "short option",
				description: "-p, -no-p",
				negatable: true
			},
			option : { 
				type: "value",
				name: "long option",
				description: "--option",
				required: true,
				coerce: "Number",
				multiple: true
			},
			method : {
				type: "value",
				name: "long option 2",
				description: "--opt",
				pattern: "^[^\\d]+$",
				enum: ["GET","POST","PUT"]
			},
		},
		args:     [
			{ name: "site name", required: true, coerce: "URL" }
		],
		examples: [
			"<commandName> -p --method GET http://www.site.com"
		],
		suggestions: [
			'...for TAB auto-completion',
			'http://www.site.com',
			'http://site.org'
		],
		tools : [
			'text',
			'input'
		]
	};
```

Typically, "schemas" for "commands" are not this large and span only a few lines
of code. You can verify this by looking at the source code for the "commands"
[in the GitHub repository](https://github.com/istem/terminal/blob/main/terminal/commands).

A full description of the "schema" can be found in the "Schema Interface"
section of this document.

## Entry Point and Exit

A "command"-"program" is invoked via its primary `main()` method, where you can
configure custom settings based on the provided options and arguments. Set up a
keypress listener, initiate connections to resources, etc.

The "program" terminates only via a forced exit command (<kbd>ESC</kbd>,
<kbd>Ctrl+C</kbd>), or when the `this.stop()` method is called from within the
"program" itself.

### Base Class Variables

While a "command"-"program" is running, the following predefined variables will
be most relevant to you:

```js
	// incoming options and arguments
	this.cmd.options; // {}
	this.cmd.args; // []

	// for setting a timer or interval,
	// use this variable to store its ID
	this.timer = null; 

	// an object containing useful Terminal properties and methods
	this.terminal;
```

The full list of reserved variables in the base class:

* **timer** - a dedicated variable for timers
* **cmd** - command-line options and arguments
* **terminal** - an object containing Terminal properties
* **running** - a flag indicating that the "program" is active
* **resolve** - an internal function for successful termination
* **reject** - an internal function for abnormal termination
* **buff** - an internal function for outputting to a buffer
* **output** - an internal function for outputting to the screen
* **tool** - an object for integrated "tools"

### Base Class Methods

Base methods from the parent class:

* **buffer ( data, index )** - buffers a piece of data
* **print ( line, index )** - output lines to the screen in the current mode
* **bindKeys ()** - activates a keypress listener
* **stop ( message )** - stops the program
* **err ( message )** - terminates the program due to an error

Overridable methods:

* **listener ( e )** - handles keypress events
* **escape ()** - performs a standard program exit

In the `buffer` and `print` methods, the `index` argument allows you to replace
previously added values. For example:

```js
main ()
{
	// since the output and buffer are initially empty,
	// you must add at least one line
	this.print ( 'First line' ); 
	this.print ( 'Second line' ); 
	this.buffer ( 'First data chunk' ); 

	// now the buffer and output contain lines
	// that can be edited by their index
	this.buffer ( 'First modified data chunk', 1 ); 

	// to modify the very first line in the output,
	// use index 2,
	// since exactly 2 lines were output previously
	this.print ( 'First edited line', 2 ); 

	this.stop ();
}
```

The `listener` method can be overridden by a "command"-"program" to handle user
keypresses. It receives a data object containing properties from the original
`keydown` event. 

```js
{
	key      : eventOrig.key,
	code     : eventOrig.code,
	which    : eventOrig.which,
	keyCode  : eventOrig.keyCode,
	shiftKey : eventOrig.shiftKey,
	ctrlKey  : eventOrig.ctrlKey,
	metaKey  : eventOrig.metaKey
}
```

### Useful properties

The following properties and methods are available during the execution of a
"command":

Text formatting:

```js
this.ansiI ( text ); // italic
this.ansiU ( text ); // underline
this.ansiV ( text ); // invert
// etc...
```

Resetting text formatting:

```js
this.ansi0 ( text );
```

Terminal screen grid parameters:

```js
this.terminal.grid { rows, cols, tabSize };
```

Switching screen output to "shadow" mode:

```js
/**
* @param title string The title string for the top line
*/
this.terminal.screen ( 'shadow', title );
```

Switching the screen back:

```js
this.terminal.screen ( 'standart' );
```

Clearing the screen (clears all output on the screen in the current mode):

```js
this.terminal.clear ();
```

Playing sounds:

```js
/**
 * @param duration float Duration in seconds
 * @param pitch integer Pitch ( -10..10 )
 * @param ramp boolean Fade-out enabled/disabled
 */
this.terminal.beep ( duration, pitch, ramp );

/**
 * Key-press sound
 */
this.terminal.clack ();
```

## Schema Interface

Full description of the "schema" interface for a "command" or "program":

```js
interface Schema
{
  // Command name (required)
  name              : string; 
  description      ?: string; 
  // Additional information for --help
  help             ?: string; 
  version          ?: string; 
  // How to handle options not defined in the schema:
  // throw an error or ignore
  unknownOption    ?: 'strict' | 'ignore'; 
  // Allow grouping of short options (e.g., -fGh => f, G, h)
  allowCombined    ?: boolean; 
  // Add remaining arguments to an arguments array
  multipleFirstArg ?: boolean; 
  // List of strings providing usage examples
  // for the command (for --help)
  examples         ?: string[]
  // List of auto-completions for the command's
  // positional arguments
  // (triggered by pressing TAB)
  suggestions      ?: string[]
  // List of tools to include (see description below)
  tools            ?: string[]

  // List of options: "option: {specification}"
  options?: { <OptionSpec>{}
	| {
		// 'boolean' - an option without a parameter (required)
		// (e.g., -f, --force)
		type         : 'boolean'; 
		// Name for --help
		name        ?: string; 
		description ?: string
		required    ?: boolean; 
		// Allows multiple values
		// (e.g., -vvv, -v -v -v => [true, true, true])
		multiple    ?: boolean; 
		// Enables a "negative" version of the option
		// (e.g., --no-color => color=false)
		negatable   ?: boolean; 
	  }
	| {
		// 'value' - an option with a parameter (required)
		// (e.g., -p 22, --port 22)
		type         : 'value'; 
		// Name for --help
		name        ?: string; 
		description ?: string
		required    ?: boolean; 
		// allows multiple values
		// (e.g., -H "Host:..." -H "Content..."
		//   => ["Host:...", "Content..."])
		multiple    ?: boolean; 
		// enables the specification of a "negative" option
		// (e.g., --no-color => color=null)
		negatable   ?: boolean; 
		// a strict list of allowed values
		// (e.g., ["GET", "POST", "HEAD"...])
		enum        ?: string[]
		// additional type for validation and conversion
		// 'Number', 'Boolean', 'Date', 'URL', 'JSON', 'RegExp'
		coerce      ?: string
		// additional validation via a regular expression
		pattern     ?: regexp string; 
		// Note:
		//  for option.type=value, it is possible to specify
		//  a range of numeric values ​​in a shorthand format entry
		//  --opt 12..24 | --opt 12,15,27
		//  a third parameter - to specify a step for the range
		//  --opt 24..12..-2
	  }
	}
  // a list of unnamed, ordered positional arguments
  // (in the order they are entered)
  args             ?:[ <ArgumentSpec>[]
		// name of the argument (required field)
		name            : string; 
		description    ?: string
		required       ?: boolean; 
		// Additional type for validation and conversion
		// 'Number', 'Boolean', 'Date', 'URL', 'JSON', 'RegExp'
		// (if a match is found among the provided arguments,
		//   - the value of the matching argument will be used)
		coerce         ?: string
		// additional validation via a regular expression
		// (if a match is found among the provided arguments,
		//   - the value of the matching argument will be used)
		pattern        ?: regexp string; 
	]
}
```

## Examples

Example of argument definition:

1. **command** `http://url.com`
2. **command** `8080 http://url.com`

Schema:

```js
	args: [
		{ name: 'port', coerce: 'Number' },
		{ name: 'url', coerce: 'URL' }
	]
```

Result:

```js
1) this.cmd.args[0] = <URL_object> ('http://url.com');

2) this.cmd.args[0] = 8080; 
   this.cmd.args[1] = <URL_object> ('http://url.com');
```

Example of defining options:

1. **command** 
	 `-p 80` 
	 `-H "Content-Type: text/plain"` 
	 `-H "Content-Length: 12345"` 
	 `-m POST`
2. **command** `-p 80..85`

Scheme:

```js 
	options: { 
		p: { type: 'value', name: 'port', coerce: 'Number' }, 
		H: { type: 'value', name: 'header', multiple: true }, 
		m: { type: 'value', name: 'method', enum: ['GET', 'POST'] } 
	}
```

Result:

```js
1) this.cmd.options.p = 80; 
   this.cmd.options.H = [ 
		"Content-Type: text/plain", 
		"Content-Length: 12345" 
	]; 
   this.cmd.options.m = 'POST';

2) this.cmd.options.p = [ 80, 81, 82, 83, 84, 85 ];
```

An example of a simple program:

```js
Registry.put ( class Command_hello extends Registry.Command
{
	static schema =
	{
		name: 'hello',
		description: 'Example Hello',
		options: {
			name: {
				type:'value',
				description: 'Your name'
			}
		},
		args: []
	};

	listener(e)
	{
		this.print ( `You pressed: ${e.key}`, 1 );

		this.stop ();
	}

	main()
	{
		this.bindKeys();

		const name = this.cmd.options.name || 'Stranger';

		this.print (`Hello, ${name}!`);

		this.print ( 'Press any key...' );
	}
});
```

The finished file should be named like the "command" (e.g., `hello.js`) and
placed in the `/commands` directory.

Once installed, it can be invoked from the command line:

```bash
hello --name "John Connor"
```

## Errors

For formatting errors and exceptions, the Terminal provides an `Stderr` class
with informative status codes:

```js
new Stderr ('Ready', 0);       // OK Ready
new Stderr ('Error', 1);       // ERR Error
new Stderr ('Warning', 2);     // WRN Warning
new Stderr ('Information', 3); // INF Information
```

# Tools

To reuse code blocks, you can move them into a separate module file referred to
in the current project as a "tool."

To include a "tool" in your "command"-"program", add its name to the "schema"
definition:

```js
	tools: [ 'toolName' ]
```

Once added, when the "command"-"program" is executed, an instance of the
"toolName" module will be available as a named property of the class:

```js
	this.tool.toolName;
```

The Terminal currently includes the following "tools" that you may find useful:

* **input** - a simple module for capturing user text input
* **text** - utilities for text manipulation, including centering, trimming,
  line-by-line output, and handling emojis or other complex characters
* **crypto** - for generating keys, encrypting and decrypting data
* **db** - a tool for working with IndexedDB

## input

A simple "tool" for handling user text input.

Integration within a "command" schema:

```js
	tools : [ 'input' ]
```

Base methods of the "input" tool:

* **start ( callback )** - activates input mode
* **end ()** - terminates input and clears the input area
* **clear ()** - clears the data entered by the user
* **prompt ( string )** - sets a custom prompt string
* **result ( text )** - provides additional informational text
* **handler ( e )** - handles keyboard key presses

Base properties of the "input" tool:

* **maxLen** - the maximum allowed length for input text
* **active** - a flag indicating whether input is currently active
* **rows** - the number of rows currently occupied by the module

The `callback` function for the `start` method receives two arguments: the first
is the text entered by the user, and the second is a flag indicating whether
input has been terminated (e.g., if the user entered the exit command `:q` ).

Usage example:

```js
listener ( e )
{
	if ( this.tool.input.active )
	{
		return this.tool.input.handler ( e ); 
	}
}
input ( value, exitFlag )
{
	this.print ( value, 2 ); 

	this.tool.input.clear (); 

	if ( exitFlag ) this.stop ();
}
main ()
{
	this.bindKeys();

	this.print ( 'Type something and press Enter...' );
	this.print ( ' ' );

	this.tool.input.start (
			( v, e ) => this.input ( v, e ),
			'input>'
		);
}
```

## text

A module for handling text, including screen output within specified boundaries,
centering lines, processing complex UTF-8 characters (such as emojis or
hieroglyphs) while accounting for ANSI-formatted text sequences and rendering
tables.

Integration within the "command" schema:

```js
	tools : [ 'text' ]
```

Base methods of the "text" tool:

* **cls ()** - clears the screen by filling it with empty lines;
  prepares the environment for "shadow" screen mode.
* **clean ( text )** - prepares complex text for output.
* **strlen ( string )** - returns the length of a string based on the visual
  width of its characters, including complex, multi-byte symbols.
* **split ( text, width )** - breaks long text into individual lines.
* **crop ( string, width )** - truncates a string to a specified width.
* **center ( string, width, spaceSym )** - centers text.
* **firstUpper ( string )** - capitalizes the first letter.
* **splitJson ( json )** - formats JSON for pretty output.
* **table ( tableString, width )** - formats tables.
* **fprint (...)** - outputs an array of strings to the full screen.
* **scrollbar (...)** - calculates scrollbar parameters.

Additional methods and their respective parameters can be reviewed
[in the source code on GitHub](https://github.com/istem/terminal/blob/main/terminal/tools/text.js).


Usage example. Suppose the input contains complex text, such as emojis,
hieroglyphs, etc. 

```bash
command < utf16-emodji.txt
```

Example of usage in code:

```js
main ()
{
	const width = this.terminal.grid.cols;

	this.cmd.args.forEach ( ( line ) =>
	{
		this.tool.text.split (
			this.tool.text.clean ( line ),
			width
		).forEach ( ( str ) => this.print ( str ) );
	}
}
```

Example output:

漢字 日本語 한자漢字 日本語 한자漢字 日本語 한자漢字 日本語 한자漢字 日本語 한자漢字 日本語 한자漢字
日本語 한자漢字 日本語 한자漢字 日本語 한자漢字 日本語 한자漢字 日本語 한자

ABC 123 ⛅ 🌶️  | ⛅ 🌶️ 👨‍👩‍👧‍👦 👩🏽‍💻 🇷🇺 1️⃣ | 漢字 日本語 한자 | ──┬── █▓▒░ | © ® ™ → ✓ ○ ⚑ ❤️
1️⃣ #️⃣ ☀️ ✈️ ⚠️

## crypto

This "tool" can be used to encrypt and decrypt data for storage or for exchange
over an open channel.

Integration in a "command" "schema":

```js
	tools : [ 'crypto' ]
```

Base methods:

* **uuid ()** - returns a UUID
* **pkey ()** - exports the local public key,
  to be sent to a remote party.
* async **encrypt ( data, remotePublicKey )** - encrypts data
  for a specified public key
* async **decrypt ( data, remotePublicKey )** - decrypts data
  using a remote party's public key
* async **phrase ( passphrase, salt )** - generates a key pair
  based on a passphrase

## db

A tool for working with `indexedDB`, based on asynchronous methods.

Integration in a "command" "schema":

```js
	tools : [ 'db' ]
```

Base methods for working with the database Data:

* **store ( storeKey, storeName )** - add a custom store
* async **open ()** - connect to the database
* async **set ( key, value, storeKey )** - set a value
* async **get ( key, storeKey )** - retrieve a value
* async **del ( key, storeKey )** - delete a value

Other methods can be explored
[in the source code on GitHub](https://github.com/istem/terminal/blob/main/terminal/tools/db.js).

Usage example:

```js
main ()
{
	// initialize a custom store
	this.tool.db.store ( 'my_store', 'my_store_db' );
}

async setDB ()
{
	// connect to the database
	await this.tool.db.open (); 

	await this.tool.db.set ( 'key1', 'value1', 'my_store' );
}

async getDB ()
{
	await this.tool.db.open (); 

	return await this.tool.db.get ( 'key1', 'my_store' );
}
```

## Creating a tool

To write your own "tool," use the JS template located at
`/tools/template-tool.js`:

```js
/**
 * Tool for Terminal Commands
 *
 * @type <Tool>
 */

Registry.put ( class Tool_<toolName>
{
	static tool = '<toolName>';

	parent;

	constructor ( parent )
	{
		this.parent = parent;
	}

	destructor ()
	{
		this.parent   = null;
		// in this method, you should close and remove
		// all resources opened by the module,
		// including objects and references
	}

	/* ...your code... */
	myMethod () { return 'OK'; }
});
```

A new "tool" module should be named `<toolName>.js` and placed in the `/tools`
directory of your project. It can then be declared within the "schema" of your
"command"-"program":

```js
	tools : [ 'toolName' ]
```

And used at runtime:

```js
main()
{
	this.tool.toolName.myMethod ();
}
```

# Programs

The terminal comes with a minimal set of demonstration "commands"-"programs" to
help you get started:

System:

* **install** - install other "commands"-"programs"
* **help** - display descriptions of "commands"
* **history** - navigate through the history of entered "commands"
* **reset** - reset history and clear the screen
* **clear** - just clear screen
* **exit** - exit the Terminal

For basic text manipulation:

* **echo** - output text to the screen
* **grep** - search through text
* **less** - display large blocks of text

For entertainment:

* **game** - tiny demo game
* **chat** - simple WebRTC-based chat with a signaling server.

Instructions and description:

* **manual** - a viewer for Markdown (.md) files;
  this documentation itself is an example.

# License

This project is provided under the standard Apache 2.0 License, which can be
reviewed in the project's
[GitHub repository](https://github.com/istem/terminal/blob/main/LICENSE)
(see the LICENSE file).

# Warranties

The project is made available for public use "as is," subject to the terms of
the open-source license. You may use it for lawful purposes whether for your own
needs or to distribute a product based on this project to third parties but
there are no guarantees regarding uninterrupted operation (of the whole or any
part of the project), the absence of errors, or that it will meet your specific
expectations. The author disclaims all liability for any unlawful use of the
project by third parties, for any direct or indirect losses resulting from such
use, and for any damages caused to third parties due to force majeure events.
Furthermore, the author strictly prohibits the use of this project or any
components there of by neural network or other AI-agents for any purpose.

In short: enjoy using it, boys and girls!
