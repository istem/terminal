
/**
 * Testing game for Terminal Commands
 * 
 * @type command
 */

Registry.put ( class Command_game extends Registry.Command
{
	static schema =
	{
		name          : 'game',
		description   : 'Demo tiny game',
		version       : '1.0',
		unknownOption : 'strict',
		allowCombined : false,
		options:
		{
			s:	{ type: 'value', name: 'Speed', description: 'one of 1..9', coerce: 'Number', pattern: "^[1-9]$" },
			bird:	{ type: 'boolean', description: 'Bird activity', negatable: true },
			//ship:	{ type: 'boolean', description: 'Ship display', negatable: true },
			shot:	{ type: 'boolean', description: 'Shot activity', negatable: true },
		},
		args: []
	};
	
	listener ( e )
	{
		const ekey = e.key.toLowerCase();
		
		if ( ekey === 'q' )
		{
			return this.escape( 1 );
		}
		if ( this.gameover && this.intro )
		{
			if ( ekey === 'enter' )
			{
				if ( this.gameover )
				{
					this._gameover();
				}
			}
		}

		if ( this.aaam.v || this.boom.v )
		{
			return;
		}

		if ( ekey === ' ' )
		{
			if ( this.shot.v )
			{
				return;
			}
			
			this.shot.v = true;
			this.shot.x = this.ship.x - parseInt(this.ship._.length / 2 );
			this.shot.y = this.ship.y;
			
			let _zy = Math.abs ( this.ship.y - this.bird.y ) > Math.abs ( this.ship.x - this.bird.x ) ? 1:0;
			let _zx = _zy ? 0 : 1;
			
			this.shot.s[1] = (( this.ship.y > this.bird.y ) ? -2 : 2) * _zy;
			this.shot.s[0] = (( this.ship.x > this.bird.x ) ? -3 : 3) * _zx;
			
			this.terminal.beep ( .05, 10, 1 );
		}
		else if ( ! ['arrowleft','arrowright','arrowup','arrowdown'].includes ( ekey ) )
		{
			return;
		}
		
		
		let x = this.ship.x;
		let y = this.ship.y;
		
		let rx = (Math.abs(this.ship.x-this.bird.x) <= ( this.ship._.length * 2 )) ? 2 : 1;
		let ry = (Math.abs(this.ship.y-this.bird.y) <= ( 2 )) ? 2 : 1;
		
		if ( ekey === 'arrowleft' )
		{
			x -= rx;
		}
		else if ( ekey === 'arrowright' )
		{
			x += rx;
		}
		else if ( ekey === 'arrowup' )
		{
			y += ry;
		}
		else if ( ekey === 'arrowdown' )
		{
			y -= ry;
		}
	
		if ( y >= this.grid.length ) { y = this.grid.length -1; }
		if ( y <= 0 ) { y = 0; }
		if ( x >= this.grid[0].length ) { x = this.grid[0].length -1; }
		if ( x <= this.ship._.length ) { x = this.ship._.length; }
		
		this.ship.x = x;
		this.ship.y = y;
		
		if ( ! this.shot.v )
		{
			//this.shot.x = x - parseInt(this.ship._.length / 2 );
			//this.shot.y = y;
		}
	}
	
	tick ()
	{
		this._draw ( this.scor );
		
		if ( ! this.aaam.v )
		{
			this._draw ( this.ship );
		}
		
		this._draw ( this.shot );
		
		if ( ! this.boom.v )
		{
			this._draw ( this.bird );
		}
		
		if ( ! this.aaam.v && ! this.boom.v )
		{
			this._test ();
		}
		
		this.grid.forEach ( ( line, index ) =>
		{
			this.print ( line.join(''), index + 1 );
		});

		
		if ( this.shot.v )
		{
			this.shot.y += this.shot.s[1];
			
			if (
				this.shot.y >= this.grid.length
				||
				this.shot.y < 0
			) {
				this.shot.v = false;
				this.shot.y = this.ship.y;
			}
			
			this.shot.x += this.shot.s[0];
			
			if (
				this.shot.x >= this.grid[0].length
				||
				this.shot.x < 0
			) {
				this.shot.v = false;
				this.shot.x = this.ship.x - parseInt(this.ship._.length/2);
			}
		}
		

		if ( this.aaam.v )
		{
			return this._anim ( this.aaam, this.ship );
		}
		if ( this.boom.v )
		{
			return this._anim ( this.boom, this.bird );
		}

		let tx = this.gameover ? this.scor.x : this.ship.x;
		let ty = this.gameover ? this.scor.y : this.ship.y;

		let gx = (this.bird.x > tx) ? -1 : 1;
		let gy = (this.bird.y > ty) ? -1 : 1;
		
		let rx = Math.random();
		let ry = Math.random();
		
		if ( rx > .3 ) { gx *= -1; }
		if ( ry > .3 ) { gy *= -1; }
		
//		let k1 = .95, k2 =.5;
//		
//		if ( this.scor.s[0] > 0 )
//		{
//			this.scor.s[1] / this.scor.s[0]
//		}
		
		
		let sx = ( rx > .95 ) ? -1*gx :( ( rx > .5 ) ? 0 : 1*gx);
		let sy = ( ry > .95 ) ? -1*gy :( ( ry > .5 ) ? 0 : 1*gy);
		
		
		let x = this.bird.x + sx;
		let y = this.bird.y + sy;
		
		if ( y >= this.grid.length ) { y = this.grid.length -1; }
		if ( y <= 0 ) { y = 0; }
		if ( x >= this.grid[0].length ) { x = this.grid[0].length -1; }
		if ( x <= this.bird._.length ) { x = this.bird._.length; }
		
		this.bird.x = x;
		this.bird.y = y;
		
		//this.bird.v = ( Math.random() > .1 );
		
		if ( this.gameover )
		{
			x = parseInt ( this.scor.x - gx );
			y = parseInt ( this.scor.y - gy );
//			x = parseInt ( this.scor.x + this.scor.ix );
//			y = parseInt ( this.scor.y + this.scor.iy );
			
			if ( y >= this.grid.length ) { y = this.grid.length -1; this.scor.iy=-this.scor.iy; }
			if ( y <= 0 ) { y = 0; this.scor.iy=-this.scor.iy; }
			if ( x >= this.grid[0].length ) { x = this.grid[0].length -1; this.scor.ix=-this.scor.ix; }
			if ( x <= this.scor._.length ) { x = this.scor._.length; this.scor.ix=-this.scor.ix; }
			
			this.scor.ix = Math.sign ( this.scor.ix ) * ((rx>0.5) ? 1 : -1);
			this.scor.iy = Math.sign ( this.scor.iy ) * ((ry>0.5) ? 1 : -1);
			
			this.scor.x = x;
			this.scor.y = y;
		}
	}
	
	_anim ( target, victim )
	{
		if ( ! target.v )
		{
			return;
		}
		target.x = victim.x;
		target.y = victim.y;
		target._ = target.s [ parseInt(target.i) ];
		
		target.i += !! this.cmd.options.t ? (this.cmd.options.t / 10) : .5 ;
		
		if ( target.i >= target.s.length )
		{
			target.v = false;
			target.i = 0;
			
			victim.y += ( victim.y > ( this.grid.length / 2 ) ) ? -2 : +2;
			if (
				victim.y > this.grid.length
				||
				victim.y <= 0
			) {
				victim.y = parseInt(this.grid.length / 2);
			}
			victim.x += ( victim.x > ( this.grid[0].length / 2 ) ) ? -5 : +5;
			if (
				victim.x > this.grid[0].length
				||
				victim.x <= 0
			) {
				victim.x = parseInt(this.grid[0].length / 2);
			}
			this._draw ( victim );
		}
		this._draw ( target );
	}
	
	_test ()
	{
		if ( this.aaam.v || this.boom.v )
		{
			return false;
		}
		
		let slen = this.ship._.length;
		let tlen = this.shot._.length;
		let rlen = this.bird._.length;
		
		if (
			(this.bird.di && this.ship.di)
			&&
			this.bird.v
			&&
			this.ship.y === this.bird.y
			&&
			this.ship.x > (this.bird.x - rlen)
			&&
			( this.ship.x - slen ) < this.bird.x
		) {
			//this.bird.v = true;
			this.aaam.v = true;
			this.shot.v = false;
			
			this.scor.s[1]++;
			this.scor._ = this.scor.s.join(':');
			
			if ( this.scor.s[1] >= this.scor.w )
			{
				this._gameover ();
			}
			this.terminal.beep ( .1, -10 );
			try{navigator.vibrate(15);}catch(e){};
			return true;
		}
		else if (
			(this.bird.di && this.shot.di)
			&&
			this.bird.v && this.shot.v
			&&
			this.shot.y === this.bird.y
			&&
			this.shot.x > (this.bird.x - rlen)
			&&
			( this.shot.x - tlen ) < this.bird.x
		) {
			//this.bird.v = true;
			this.boom.v = true;
			this.shot.v = false;
			
			this.scor.s[0]++;
			this.scor._ = this.scor.s.join(':');
			
			if ( this.scor.s[0] >= this.scor.w )
			{
				this._gameover ();
			}
			this.terminal.beep ( .1, 0 );
			return true;
		}
		return false;
	}
	
	_draw ( item )
	{
		const len = item._.length;
		const img = item._.split('');
		
		let l, m;
		
		let x = item.x;
		let y = item.y;
		
		let hasm = item.hasOwnProperty ('m');
		if ( hasm )
		{
			m = item.m.split('') ;//new Array(len);
		}
		
		if ( item.x0 !== null )
		{
			// todo: before draw - fill mask for all objects
			l = len;
			while ( l-- )
			{
				this.grid [ item.y0 ][ item.x0 ] = hasm ? m[l] :  this.zero;;
				item.x0--;
			}
			
		}
		
		item.x0 = x;
		item.y0 = y;
		
		if ( item.x0 !== null )
		{
			l = len;
			while ( l-- )
			{
				if ( hasm ) m[l] = this.grid [ y ][ x ];
				if ( item.v )
				{
					this.grid [ y ][ x ] = img[l];
				}
				x--;
			}
		}
		if ( hasm ) item.m = m.join('');
	}
	text ( texts )
	{
		let y = parseInt ( (this.grid.length - texts.length) / 2 );
		
		texts.forEach ( ( line ) =>
		{
			let x = parseInt ( (this.grid[0].length - line.length) / 2 );
			for ( var i=0; i < line.length; i++ )
			{
				this.grid[y][x+i] = line[i];
			}
			y++;
		});
	}
	_intro()
	{
		const ch = '-*-@#xsu:+o0^"\'.,`';
		
		for ( let i = 0; i < this.grid.length; i++ )
		{
			for ( let k = 0; k < this.grid[i].length; k++ )
			{
				this.grid[i][k] = (Math.random()>.95) ? ch[ Math.round(Math.random()*ch.length) ] : this.zero;
			}
		}
	}
	_cls ( )
	{
		// this.terminal.clear(); // todo: clear all nodes, broken grid
		for ( let i = 0; i < this.grid.length; i++ )
		{
			this.grid[ i ] = Array.apply ( null, (new Array( this.grid[ i ].length ))).map((_) => this.zero);
		}
	}
	_gameover ()
	{
		this.scor.y = this.grid.length -1;
		this.scor.x = 6;
		this.scor.iy = -1;
		this.scor.ix = 1;
			
		if ( this.gameover )
		{
			//start new
			if ( 
				( this.scor.s[0] >= this.scor.w )
				||
				( this.scor.s[0] === this.scor.s[1] )
			) {
				this._intro();
			}
			else
			{
				this._cls();
			}
			if ( this.cmd.options.bird !== false )
			{
				this.bird.di = true;
			}
			this.ship.di = true;
			this.scor.s = [0,0];
			this.scor._ = this.scor.s.join(':');
			
			this.gameover = false;
		}
		else
		{
			// end game
			this.bird.di = false;
			this.ship.di = false;
			this.gameover = true;
			
			this.text ([
				( ! this.intro ? this.gameesc : ' ' ),
				this.gameent,
				'                         ',
				( ! this.intro
					? this.gametip
					: ( 
						( this.scor.s[0] >= this.scor.w ) 
							? this.gamewin 
							: this.gameend
					)
				)
			]);
			this.intro = true;
		}
	}

	intro    = false;
	gameover = false;
	
	gametip = '  W O R L D - E A T E R  ';
	gameesc =     ' Esc/Q for exit';
	gameent = '- Press Enter for Start -';
	gamewin =    ' Y O U   W I N  ! ';
	gameend =    ' G A M E  O V E R ';
	
	grid = [];
	ship = {
		di : true,		// activity
		v  : true,		// visible
		_  : '<-=O=->',
		m  : '       ',
		s  : null,
		x0 : null,
		y0 : null,
		x  : null,
		y  : null
	};
	
	shot = {
		di : true,
		v  : false,
		_  : '+',
		m  : ' ',
		s  : [1,1],
		x0 : null,
		y0 : null,
		x  : null,
		y  : null
	};
	
	bird = {
		di : true,
		v  : true,
		_  : '^Q^',
		//m  : '   ',
		x0 : null,
		y0 : null,
		x  : null,
		y  : null
	};
	aaam = {
		di : true,
		v  : false,
		_  : '',
		s  : ['<-=O=->', '-<=0=>-', '<-<o>->', '-<<*>>-', ' --!-- ', '  -!-  ', '   .   '],
		//m  :  '       ',
		i  : 0,
		x0 : null,
		y0 : null,
		x  : null,
		y  : null
	};
	boom = {
		di : true,
		v  : false,
		_  : '',
		s  : ['^Q^', '-Q-', '_O_', '-o-', '.o.', ' * ', ' . '],
		//m  :  '   ',
		i  : 0,
		x0 : null,
		y0 : null,
		x  : null,
		y  : null
	};
	zero = ' ';
	scor = {
		di : true,
		v  : true,
		_  : '(o)',//'0:0',
		m  : '   ',
		s  : [0,0],
		w  : 3,
		i  : 0,
		x0 : null,
		y0 : null,
		x  : null,
		y  : null,
		ix : 0,
		iy : 0
		
	};

	main ()
	{
		this.bindKeys();
		
		this.terminal.screen('shadow', this.gametip.trim());
		this.terminal.clear();

		for ( let i = 1; i < this.terminal.grid.rows; i++ )
		{
			this.grid.push ( Array.apply ( null, (new Array( this.terminal.grid.cols ))).map((_) => this.zero) );
		}

		this._intro();
		
		this.ship.y = 1 ;
		this.ship.x = parseInt ( this.grid[0].length / 2 );
		
		this.bird.y = this.grid.length -1;
		this.bird.x = parseInt(this.grid[0].length / 2)
		
		this.scor.y = this.grid.length -1;
		this.scor.x = 6;
		
		if ( this.cmd.options.bird === false )
		{
			this.bird.di = false;
		}

		let interval = (!! this.cmd.options.s ? 10 - this.cmd.options.s : 1);
		this.timer = setInterval ( () => this.tick(), interval * 50 );
		
		this._gameover();
		
		this.music();
	}
	
	music ()
	{
		const beep = this.terminal.beep;
		
		const melody = [
			[ .1, -10 ]
			//[ .1, -3 ],
			//[ .1, -3 ],
			//[ .2, 3 ],
			//[ .2, 3 ]
		];
		
		const play = () =>
		{
			if ( ! melody.length  )
			{
				return;
			}
			const vals = melody.shift();
			
			beep ( vals[0], vals[1] );
			
			setTimeout ( play, vals[0] * 1000 );
		};
		play();
	}
});