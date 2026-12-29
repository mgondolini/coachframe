import { Bell, ChevronDown, Inbox, LogOut, Plus, Settings, User } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

import { EmptyState } from "@/components/empty-state";
import { ErrorState } from "@/components/error-state";
import { PageHeader } from "@/components/page-header";
import { PageSkeleton } from "@/components/page-skeleton";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";

import { ToastDemo } from "./toast-demo";

export const metadata = { title: "Catalogo UI" };

const SWATCHES = [
  { name: "background", label: "Sfondo", className: "bg-background" },
  { name: "card", label: "Superficie", className: "bg-card" },
  { name: "foreground", label: "Testo", className: "bg-foreground" },
  { name: "muted-foreground", label: "Testo secondario", className: "bg-muted-foreground" },
  { name: "border", label: "Bordo", className: "bg-border" },
  { name: "input", label: "Bordo campi", className: "bg-input" },
  { name: "brand", label: "Verde foresta", className: "bg-brand" },
  { name: "primary", label: "Lime", className: "bg-primary" },
  { name: "wisteria", label: "Glicine", className: "bg-wisteria" },
  { name: "peach", label: "Pesca", className: "bg-peach" },
  { name: "aqua", label: "Acqua", className: "bg-aqua" },
  { name: "destructive", label: "Errore", className: "bg-destructive" },
];

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-4" aria-labelledby={`sezione-${title}`}>
      <h2 id={`sezione-${title}`} className="text-xl font-semibold">
        {title}
      </h2>
      {children}
    </section>
  );
}

export default function DevUiPage() {
  return (
    <main
      id="contenuto"
      className="mx-auto flex w-full max-w-5xl flex-col gap-12 px-4 py-10 sm:px-8"
    >
      <PageHeader
        title="Catalogo UI"
        description="Tutti i componenti nel tema Feed. Visibile solo in sviluppo."
        actions={
          <>
            <Button asChild variant="outline">
              <Link href="/dev/ui/admin">Layout admin</Link>
            </Button>
            <Button asChild variant="outline">
              <Link href="/dev/ui/cliente">Layout cliente</Link>
            </Button>
          </>
        }
      />

      <Section title="Colori">
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {SWATCHES.map((swatch) => (
            <li key={swatch.name} className="flex items-center gap-3 rounded-lg border bg-card p-2">
              <span className={`size-10 shrink-0 rounded-md border ${swatch.className}`} />
              <span className="flex flex-col">
                <span className="text-sm font-medium">{swatch.label}</span>
                <code className="text-xs text-muted-foreground">--{swatch.name}</code>
              </span>
            </li>
          ))}
        </ul>
      </Section>

      <Section title="Tipografia e raggi">
        <div className="flex flex-col gap-2">
          <p className="font-heading text-3xl">Titolo di pagina, Montserrat 30</p>
          <p className="font-heading text-xl">Titolo di sezione, Montserrat 20</p>
          <p>Testo normale, Inter 15.</p>
          <p className="text-sm text-muted-foreground">Testo secondario, Inter 14.</p>
        </div>
        <div className="flex flex-wrap gap-4">
          <div className="flex h-20 w-32 items-center justify-center rounded-lg border bg-card text-sm shadow-sm">
            14 px · ombra S
          </div>
          <div className="flex h-20 w-32 items-center justify-center rounded-xl border bg-card text-sm shadow-md">
            20 px · ombra M
          </div>
          <div className="flex h-20 w-32 items-center justify-center rounded-2xl border bg-card text-sm shadow-lg">
            28 px · ombra L
          </div>
        </div>
      </Section>

      <Section title="Bottoni">
        <div className="flex flex-wrap items-center gap-3">
          <Button>
            <Plus aria-hidden /> Azione principale
          </Button>
          <Button variant="secondary">Secondaria</Button>
          <Button variant="outline">Contorno</Button>
          <Button variant="ghost">Discreta</Button>
          <Button variant="destructive">Elimina</Button>
          <Button variant="link">Link</Button>
          <Button disabled>Disattivato</Button>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Button size="sm">Piccolo</Button>
          <Button>Normale</Button>
          <Button size="lg">Grande</Button>
          <Button size="icon" variant="outline" aria-label="Notifiche">
            <Bell aria-hidden />
          </Button>
        </div>
      </Section>

      <Section title="Campi">
        <div className="grid gap-6 sm:grid-cols-2">
          <div className="flex flex-col gap-2">
            <Label htmlFor="demo-nome">Nome</Label>
            <Input id="demo-nome" placeholder="Es. Giulia" />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="demo-email">Email</Label>
            <Input id="demo-email" type="email" aria-invalid defaultValue="non-valida" />
            <p className="text-sm text-destructive">Inserisci un indirizzo email valido.</p>
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="demo-fase">Fase</Label>
            <Select>
              <SelectTrigger id="demo-fase" className="w-full">
                <SelectValue placeholder="Scegli una fase" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="avvio">Avvio</SelectItem>
                <SelectItem value="sviluppo">Sviluppo</SelectItem>
                <SelectItem value="chiusura">Chiusura</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="flex flex-col gap-2 sm:col-span-2">
            <Label htmlFor="demo-note">Note</Label>
            <Textarea id="demo-note" placeholder="Scrivi qui le note della sessione" />
          </div>
        </div>
      </Section>

      <Section title="Card">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Card>
            <CardHeader>
              <CardTitle>Modulo 1</CardTitle>
              <CardDescription>Posizionamento e cliente ideale</CardDescription>
              <CardAction>
                <Badge variant="new">Nuovo</Badge>
              </CardAction>
            </CardHeader>
            <CardContent>3 video · 2 esercizi</CardContent>
            <CardFooter>
              <Button size="sm" variant="outline">
                Apri
              </Button>
            </CardFooter>
          </Card>
          <Card className="bg-brand text-brand-foreground">
            <CardHeader>
              <CardTitle>In evidenza</CardTitle>
              <CardDescription className="text-brand-foreground/85">
                Card viola per il contenuto da non perdere.
              </CardDescription>
            </CardHeader>
            <CardContent>Prossima sessione: martedì alle 18:00</CardContent>
          </Card>
          <div className="grid gap-4">
            <Card className="bg-tag-2">
              <CardContent>Card pesca</CardContent>
            </Card>
            <Card className="bg-success">
              <CardContent>Card acqua</CardContent>
            </Card>
          </div>
        </div>
      </Section>

      <Section title="Badge e avatar">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="new">Novità</Badge>
          <Badge variant="brand">Selezionato</Badge>
          <Badge variant="secondary">Avvio</Badge>
          <Badge variant="sand">In attesa</Badge>
          <Badge variant="success">Completato</Badge>
          <Badge variant="outline">Bozza</Badge>
          <Badge variant="destructive">Scaduto</Badge>
        </div>
        <div className="flex items-center gap-3">
          <Avatar size="sm">
            <AvatarFallback>GR</AvatarFallback>
          </Avatar>
          <Avatar>
            <AvatarFallback>MB</AvatarFallback>
          </Avatar>
          <Avatar size="lg">
            <AvatarFallback className="bg-secondary text-brand">LC</AvatarFallback>
          </Avatar>
        </div>
      </Section>

      <Section title="Tabs">
        <Tabs defaultValue="moduli">
          <TabsList>
            <TabsTrigger value="moduli">Moduli</TabsTrigger>
            <TabsTrigger value="post">Post</TabsTrigger>
            <TabsTrigger value="note">Note</TabsTrigger>
          </TabsList>
          <TabsContent value="moduli" className="pt-4">
            Contenuto della scheda Moduli.
          </TabsContent>
          <TabsContent value="post" className="pt-4">
            Contenuto della scheda Post.
          </TabsContent>
          <TabsContent value="note" className="pt-4">
            Contenuto della scheda Note.
          </TabsContent>
        </Tabs>
      </Section>

      <Section title="Finestre, menu e notifiche">
        <div className="flex flex-wrap gap-3">
          <Dialog>
            <DialogTrigger asChild>
              <Button variant="outline">Apri finestra</Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Archiviare il cliente?</DialogTitle>
                <DialogDescription>
                  Il cliente non potrà più accedere. Puoi riattivarlo in qualsiasi momento.
                </DialogDescription>
              </DialogHeader>
              <DialogFooter>
                <DialogClose asChild>
                  <Button variant="outline">Annulla</Button>
                </DialogClose>
                <Button>Archivia</Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline">
                Account <ChevronDown aria-hidden />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent className="w-56">
              <DropdownMenuLabel>Il mio account</DropdownMenuLabel>
              <DropdownMenuItem>
                <User aria-hidden /> Profilo
              </DropdownMenuItem>
              <DropdownMenuItem>
                <Settings aria-hidden /> Impostazioni
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem variant="destructive">
                <LogOut aria-hidden /> Esci
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
        <ToastDemo />
      </Section>

      <Section title="Stati della pagina">
        <div className="grid gap-6 lg:grid-cols-2">
          <EmptyState
            icon={Inbox}
            title="Nessun messaggio"
            description="Quando la tua coach ti scrive, trovi qui la conversazione."
            action={<Button>Scrivi alla coach</Button>}
          />
          <ErrorState />
        </div>
        <div className="rounded-2xl border bg-card p-6">
          <PageSkeleton />
        </div>
        <div className="flex items-center gap-3">
          <Skeleton className="size-10 rounded-full" />
          <div className="flex flex-col gap-2">
            <Skeleton className="h-4 w-40" />
            <Skeleton className="h-4 w-24" />
          </div>
        </div>
      </Section>
    </main>
  );
}
