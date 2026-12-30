<?php

namespace Database\Seeders;

use App\Models\Media;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

class FlipPlayDemoSeeder extends Seeder
{
    public function run(): void
    {
        $user = User::firstOrCreate(
            ['email' => 'demo@flipplay.test'],
            [
                'name' => 'FlipPlay Demo',
                'password' => Hash::make('password'),
            ],
        );

        $creator = User::firstOrCreate(
            ['email' => 'creator@flipplay.test'],
            [
                'name' => 'FlipPlay Creator',
                'password' => Hash::make('password'),
            ],
        );
        $creator->role = User::ROLE_CREATOR;
        $creator->save();

        $frieren = Media::firstOrCreate(
            ['title' => "Frieren: Beyond Journey's End"],
            [
                'type' => 'anime',
                'genre' => 'Fantasy',
                'description' => 'Perjalanan seorang penyihir elf setelah petualangan usai.',
            ],
        );

        Media::firstOrCreate(
            ['title' => 'Berserk'],
            [
                'type' => 'manga',
                'genre' => 'Dark Fantasy',
                'description' => 'Kisah perjuangan Guts dalam dunia yang keras.',
            ],
        );

        Media::firstOrCreate(
            ['title' => 'Fullmetal Alchemist: Brotherhood'],
            [
                'type' => 'anime',
                'genre' => 'Adventure',
                'description' => 'Dua saudara mencari cara untuk memulihkan tubuh mereka.',
            ],
        );

        $user->media()->syncWithoutDetaching([$frieren->id]);
    }
}
